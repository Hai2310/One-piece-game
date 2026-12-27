import { SKY_RAIN, skyRainRadius } from '../../shared/skyRain';
import { UNION_STAGE } from '../../shared/unions';
import type { UnionHero } from './vfx/anime/unions';
import { AirToss } from './airToss';
import { BodyReaction } from './bodyReaction';
import { signatureBonus, signatureHit, signatures } from '../../shared/heroSignatures.ts';
import { advanceDrops, createDrops, dropReach, dropDamage, spendDrop } from '../../shared/ultimateDrops';
import { DropView } from './DropView';
import { PhantomCuts } from './PhantomCuts';
import { StunCrown } from './StunCrown';
import { PassiveRing } from './PassiveRing';
import { addSignatureStacks, activatePassive, answerBlow, chargePassive, createPassive, passiveDamage, passiveView, phased,
  rewardPassive, settlePassive, canActivatePassive, passives, type PassiveView } from '../../shared/ultimatePassives';
import { clubSpinYaw, channelDuration, ultimateBeat, ultimateSpec, aimUltimate, botUltimatePoint, ultimateTravel, ultimateCooldownSeconds, usesRageForSkills, steerRate, type UltimateSpec, type UltimateCast } from '../../shared/ultimateTargeting';
import { ultimatePulse } from './UltimateEffects';
import { openStep, stepName, stepView, ultimatePlan, type StepPlan, type StepState, type StepView } from '../../shared/ultimateSteps';
import { stepDrawing, stepMotion } from './vfx/stepShapes';
import type { StepHero } from './StepArt';
import { strikeColor } from './StrikeEffects';
import type { SkillBeat } from './SkillChains';
import { ENERGY_LINKS, ENERGY_LINK_COST } from '../../shared/skillLinks';
import { mixedById, chainTiming, chainBeat, HERO_CHAINS, HERO_STROKES, mouseSequenceLabel, type MouseRoute } from '../../shared/mouseCombos';
import { RIFT_WALK_SPEED } from '../../shared/mobaWorkshop';
import * as THREE from 'three';
import { damp, dampAngle } from 'maath/easing';

// WeakMap avoids storing Fighter object references inside Three.js material.userData,
// which Three.js deep-clones via JSON.parse(JSON.stringify(userData)) inside Material.copy().
const STEALTH_MATERIAL_OWNER = new WeakMap<THREE.Material, Fighter>();
import type { LoadedAssets } from './AssetManager';
import { buildCharacterRig, type FighterRig } from './CharacterRigBuilder';
import { getActiveArenaRadius } from './Arena';
import { breathShape, breathSlot, type BreathShape } from '../../shared/dragonBreath';
import { firstOnTheWay, mobaAttackReach, MOBA_HIT_ARC_HALF_ANGLE, SKILL_BODY, SKILL_LANE } from './mobaAim';
import type { VFXManager } from './VFXManager';
import { resolveHeroAudioArchetype, type SoundManager } from './SoundManager';
import type { ProjectileManager } from './ProjectileManager';
import { KIT_MOVE_PROFILE, kitArcY, kitMoveFor, kitVia, skillBand, slotVariant, type KitMoveKind } from '../../shared/heroKits';
import { CHAIN_HOLD_MS, FOLLOW_BASE_DAMAGE, FOLLOW_REARM_MS, chainMoves, chainStep, chainSteps, followBandOfSkill, followImpactPoint, followUpFor, followUpForSlot, recastRefunds, type FollowBand, type FollowKind, type FollowPoint, type FollowTrigger, type FollowUpSpec } from '../../shared/followUps';
import { strikeTime, type ChainFoe, type FollowStrike } from './ChainStrikes';
import { chainLook, chainMotion } from './vfx/chainLooks';
import { inked } from './vfx/anime/flesh';
import type { LoadedVrmAvatar } from './VRMCharacterLoader';
import {
  resolveCanonicalFormKey,
  type Gear5ShowcaseEmote,
  type LoadedUniversalAvatar,
} from './UniversalAnimeModelLoader';
import { hasManifestModel } from './modelManifest';
import {
  FIGHTER_CATALOG,
  SKILL_VARIANTS,
  SKIN_CATALOG,
  computeEquippedRuneTotals,
  normalizeRuneSlots,
  type ComputedRuneTotals,
  type ScrollSlot,
} from '../../shared/economyCatalog';
import {
  getComboTechById,
  getCustomSkillById,
  normalizeCustomKeyCode,
  type CustomSkillBinding,
  type CustomSkillSpec,
} from '../../shared/customSkillsCatalog';
import {
  COMBO_FINISHER_MIN_HITS,
  COMBO_MOVES,
  MAX_RAGE,
  canTransformToForm,
  canUseConditionalSkill,
  evaluateHpThresholds,
  getActiveFormSkills,
  getFilledRageBars,
  getFormCurrentHpSurgePct,
  getFormHpBonusPct,
  getMobaSkillRageCost,
  getSkillRageCost,
  toggleGear4SubMode,
  withSkillScrolls,
  type ComboMoveId,
} from './combatRules';
import { MOBA_PROGRESSION } from '../../shared/mobaRules';
import { getAppLanguage, translate } from '../i18n';
import { fillKeys } from './GameSettings';
import {
  ElasticLimbController,
  type ElasticStretchOptions,
  type LuffyFormMode,
} from './ElasticLimbRenderer';
import { AwakenedFamiliarsRig, type FamiliarUpdateContext } from './AwakenedFamiliarsRig';
import { FormAuraRig, resolveHeroAuraPalette, type FormAuraUpdateContext } from './FormAuraRig';
import { getFormSyncProfile, type FormSyncProfile } from './FormSyncProfiles';
import { SecondaryMotionRig } from './SecondaryMotionRig';
import type {
  CharacterSpec,
  ConditionalSkillId,
  FighterHudState,
  FighterState,
  FormSpec,
  Gear4SubMode,
  SkillSlot,
  SkillSpec,
} from './types';

export interface ShipCombatStatusPill {
  id: 'poison' | 'armor' | 'atk' | 'speed' | 'shred';
  labelVi: string;
  valueLabel: string;
  remainingSec: number;
  colorHex: string;
  isDebuff?: boolean;
}

export type SkillMotionStyle =
  | 'standard'
  | 'combo_jab_right'
  | 'combo_hook_left'
  | 'combo_uppercut'
  | 'combo_spin_backfist'
  | 'combo_flurry_barrage'
  | 'combo_apex_smash'
  | 'combo_sweep_low'
  | 'combo_lunge_pierce'
  | 'gatling_storm'
  | 'storm_spiral'
  | 'thumb_blow_giant'
  | 'thumb_blow_corkscrew'
  | 'giant_leg_axe'
  | 'twin_bazooka'
  | 'rocket_slingshot'
  | 'corkscrew_rifle'
  | 'soru_blink'
  | 'thunder_bagua_blitz'
  | 'sky_meteor_drop'
  | 'handstand_spin'
  | 'vertical_split_kick'
  | 'spin_tornado'
  | 'spin_sweep'
  | 'roar_mouth_beam'
  | 'beam_cast'
  | 'overhead_cleave'
  | 'ground_slam'
  | 'sword_iaido'
  | 'sword_iaido_ult'
  | 'sword_slash'
  | 'flurry_kick'
  | 'flurry_kick_ult'
  | 'beam_cast_ult'
  | 'sky_summon_ult'
  | 'ground_slam_ult';

export type ExtendedComboMoveId =
  | ComboMoveId
  | 'light_7_gatling'
  | 'combo_7_gatling'
  | 'combo_jji'
  | 'combo_jji_pierce'
  | 'combo_jjju'
  | 'combo_jjju_cyclone'
  | 'combo_wjju'
  | 'combo_wjju_rave'
  | 'combo_sjji'
  | 'combo_sjji_sweep'
  | 'combo_kju'
  | 'combo_kju_soru'
  | 'combo_jki'
  | 'combo_jki_counter'
  | 'combo_ui_chain'
  | 'combo_jjlo'
  | 'combo_jjlo_ult';

interface InternalExtendedComboSpec {
  techId: string;
  label: string;
  baseDamage: number;
  startupSec: number;
  activeSec: number;
  recoverySec: number;
  knockback: number;
  launchY: number;
  guardDamage: number;
  hakiGain: number;
  hits: number;
  unblockable?: boolean;
  guardBreak?: boolean;
  superArmor?: boolean;
  burn?: boolean;
  hakiLightning?: boolean;
  groundSlam?: boolean;
  motionStyle: SkillMotionStyle;
  hitstopKey: 'light' | 'heavy' | 'skill' | 'ultimate';
  range: number;
  fwdSpeed: number;
  jumpVelY?: number;
  defaultAccentCss: string;
  inputBadge: string;
}

const EXTENDED_COMBO_SPECS: Record<string, InternalExtendedComboSpec> = {
  light_7_gatling: {
    techId: 'combo_7_gatling',
    label: '7-Hit Gatling Overdrive',
    baseDamage: 186,
    startupSec: 0.08,
    activeSec: 0.44,
    recoverySec: 0.3,
    knockback: 25,
    launchY: 8.8,
    guardDamage: 92,
    hakiGain: 20,
    hits: 8,
    guardBreak: true,
    superArmor: true,
    hakiLightning: true,
    groundSlam: true,
    motionStyle: 'gatling_storm',
    hitstopKey: 'skill',
    range: 9.4,
    fwdSpeed: 12,
    defaultAccentCss: '#f43f5e',
    inputBadge: 'J×7',
  },
  combo_7_gatling: {
    techId: 'combo_7_gatling',
    label: '7-Hit Gatling Overdrive',
    baseDamage: 186,
    startupSec: 0.08,
    activeSec: 0.44,
    recoverySec: 0.3,
    knockback: 25,
    launchY: 8.8,
    guardDamage: 92,
    hakiGain: 20,
    hits: 8,
    guardBreak: true,
    superArmor: true,
    hakiLightning: true,
    groundSlam: true,
    motionStyle: 'gatling_storm',
    hitstopKey: 'skill',
    range: 9.4,
    fwdSpeed: 12,
    defaultAccentCss: '#f43f5e',
    inputBadge: 'J×7',
  },
  combo_jji: {
    techId: 'combo_jji',
    label: 'Thunder Piercer Cancel',
    baseDamage: 172,
    startupSec: 0.09,
    activeSec: 0.22,
    recoverySec: 0.28,
    knockback: 21,
    launchY: 6.4,
    guardDamage: 85,
    hakiGain: 15,
    hits: 3,
    guardBreak: true,
    superArmor: true,
    hakiLightning: true,
    motionStyle: 'thunder_bagua_blitz',
    hitstopKey: 'skill',
    range: 9.8,
    fwdSpeed: 24,
    defaultAccentCss: '#38bdf8',
    inputBadge: 'J+J+I',
  },
  combo_jji_pierce: {
    techId: 'combo_jji',
    label: 'Thunder Piercer Cancel',
    baseDamage: 172,
    startupSec: 0.09,
    activeSec: 0.22,
    recoverySec: 0.28,
    knockback: 21,
    launchY: 6.4,
    guardDamage: 85,
    hakiGain: 15,
    hits: 3,
    guardBreak: true,
    superArmor: true,
    hakiLightning: true,
    motionStyle: 'thunder_bagua_blitz',
    hitstopKey: 'skill',
    range: 9.8,
    fwdSpeed: 24,
    defaultAccentCss: '#38bdf8',
    inputBadge: 'J+J+I',
  },
  combo_jjju: {
    techId: 'combo_jjju',
    label: 'Tempest Vortex Cancel',
    baseDamage: 188,
    startupSec: 0.09,
    activeSec: 0.32,
    recoverySec: 0.28,
    knockback: 18,
    launchY: 11.2,
    guardDamage: 74,
    hakiGain: 16,
    hits: 5,
    guardBreak: true,
    superArmor: true,
    hakiLightning: true,
    motionStyle: 'spin_tornado',
    hitstopKey: 'skill',
    range: 9.2,
    fwdSpeed: 15,
    defaultAccentCss: '#22c55e',
    inputBadge: 'J+J+J+U',
  },
  combo_jjju_cyclone: {
    techId: 'combo_jjju',
    label: 'Tempest Vortex Cancel',
    baseDamage: 188,
    startupSec: 0.09,
    activeSec: 0.32,
    recoverySec: 0.28,
    knockback: 18,
    launchY: 11.2,
    guardDamage: 74,
    hakiGain: 16,
    hits: 5,
    guardBreak: true,
    superArmor: true,
    hakiLightning: true,
    motionStyle: 'spin_tornado',
    hitstopKey: 'skill',
    range: 9.2,
    fwdSpeed: 15,
    defaultAccentCss: '#22c55e',
    inputBadge: 'J+J+J+U',
  },
  combo_wjju: {
    techId: 'combo_wjju',
    label: 'Sky Rising Rave',
    baseDamage: 184,
    startupSec: 0.08,
    activeSec: 0.3,
    recoverySec: 0.26,
    knockback: 11,
    launchY: 14.2,
    guardDamage: 66,
    hakiGain: 16,
    hits: 4,
    superArmor: true,
    burn: true,
    hakiLightning: true,
    motionStyle: 'vertical_split_kick',
    hitstopKey: 'skill',
    range: 8.8,
    fwdSpeed: 13,
    jumpVelY: 13.0,
    defaultAccentCss: '#38bdf8',
    inputBadge: 'W+J+J+U',
  },
  combo_wjju_rave: {
    techId: 'combo_wjju',
    label: 'Sky Rising Rave',
    baseDamage: 184,
    startupSec: 0.08,
    activeSec: 0.3,
    recoverySec: 0.26,
    knockback: 11,
    launchY: 14.2,
    guardDamage: 66,
    hakiGain: 16,
    hits: 4,
    superArmor: true,
    burn: true,
    hakiLightning: true,
    motionStyle: 'vertical_split_kick',
    hitstopKey: 'skill',
    range: 8.8,
    fwdSpeed: 13,
    jumpVelY: 13.0,
    defaultAccentCss: '#38bdf8',
    inputBadge: 'W+J+J+U',
  },
  combo_sjji: {
    techId: 'combo_sjji',
    label: 'Low Sweep Launcher',
    baseDamage: 178,
    startupSec: 0.09,
    activeSec: 0.26,
    recoverySec: 0.28,
    knockback: 9.5,
    launchY: 14.6,
    guardDamage: 96,
    hakiGain: 15,
    hits: 3,
    guardBreak: true,
    superArmor: true,
    groundSlam: true,
    motionStyle: 'handstand_spin',
    hitstopKey: 'skill',
    range: 8.6,
    fwdSpeed: 12,
    defaultAccentCss: '#eab308',
    inputBadge: 'S+J+J+I',
  },
  combo_sjji_sweep: {
    techId: 'combo_sjji',
    label: 'Low Sweep Launcher',
    baseDamage: 178,
    startupSec: 0.09,
    activeSec: 0.26,
    recoverySec: 0.28,
    knockback: 9.5,
    launchY: 14.6,
    guardDamage: 96,
    hakiGain: 15,
    hits: 3,
    guardBreak: true,
    superArmor: true,
    groundSlam: true,
    motionStyle: 'handstand_spin',
    hitstopKey: 'skill',
    range: 8.6,
    fwdSpeed: 12,
    defaultAccentCss: '#eab308',
    inputBadge: 'S+J+J+I',
  },
  combo_kju: {
    techId: 'combo_kju',
    label: 'Soru Phantom Cancel',
    baseDamage: 182,
    startupSec: 0.07,
    activeSec: 0.22,
    recoverySec: 0.25,
    knockback: 18,
    launchY: 7.5,
    guardDamage: 78,
    hakiGain: 16,
    hits: 3,
    guardBreak: true,
    superArmor: true,
    hakiLightning: true,
    motionStyle: 'soru_blink',
    hitstopKey: 'skill',
    range: 9.6,
    fwdSpeed: 18,
    defaultAccentCss: '#ec4899',
    inputBadge: 'K+J+U',
  },
  combo_kju_soru: {
    techId: 'combo_kju',
    label: 'Soru Phantom Cancel',
    baseDamage: 182,
    startupSec: 0.07,
    activeSec: 0.22,
    recoverySec: 0.25,
    knockback: 18,
    launchY: 7.5,
    guardDamage: 78,
    hakiGain: 16,
    hits: 3,
    guardBreak: true,
    superArmor: true,
    hakiLightning: true,
    motionStyle: 'soru_blink',
    hitstopKey: 'skill',
    range: 9.6,
    fwdSpeed: 18,
    defaultAccentCss: '#ec4899',
    inputBadge: 'K+J+U',
  },
  combo_jki: {
    techId: 'combo_jki',
    label: 'Ryuo Feint Rupture',
    baseDamage: 196,
    startupSec: 0.08,
    activeSec: 0.22,
    recoverySec: 0.28,
    knockback: 24,
    launchY: 8.2,
    guardDamage: 100,
    hakiGain: 18,
    hits: 2,
    unblockable: true,
    guardBreak: true,
    superArmor: true,
    hakiLightning: true,
    groundSlam: true,
    motionStyle: 'twin_bazooka',
    hitstopKey: 'skill',
    range: 9.4,
    fwdSpeed: 16,
    defaultAccentCss: '#f97316',
    inputBadge: 'J+K+I',
  },
  combo_jki_counter: {
    techId: 'combo_jki',
    label: 'Ryuo Feint Rupture',
    baseDamage: 196,
    startupSec: 0.08,
    activeSec: 0.22,
    recoverySec: 0.28,
    knockback: 24,
    launchY: 8.2,
    guardDamage: 100,
    hakiGain: 18,
    hits: 2,
    unblockable: true,
    guardBreak: true,
    superArmor: true,
    hakiLightning: true,
    groundSlam: true,
    motionStyle: 'twin_bazooka',
    hitstopKey: 'skill',
    range: 9.4,
    fwdSpeed: 16,
    defaultAccentCss: '#f97316',
    inputBadge: 'J+K+I',
  },
  combo_ui_chain: {
    techId: 'combo_ui_chain',
    label: 'Dual Haki Resonance [U→I]',
    baseDamage: 218,
    startupSec: 0.09,
    activeSec: 0.28,
    recoverySec: 0.3,
    knockback: 26,
    launchY: 9.4,
    guardDamage: 100,
    hakiGain: 18,
    hits: 4,
    guardBreak: true,
    superArmor: true,
    burn: true,
    hakiLightning: true,
    groundSlam: true,
    motionStyle: 'thunder_bagua_blitz',
    hitstopKey: 'skill',
    range: 10.2,
    fwdSpeed: 22,
    defaultAccentCss: '#c084fc',
    inputBadge: 'U→I',
  },
  combo_jjlo: {
    techId: 'combo_jjlo',
    label: 'Heaven-Split Cataclysm',
    baseDamage: 248,
    startupSec: 0.12,
    activeSec: 0.34,
    recoverySec: 0.34,
    knockback: 30,
    launchY: 11.5,
    guardDamage: 100,
    hakiGain: 20,
    hits: 4,
    unblockable: true,
    guardBreak: true,
    superArmor: true,
    burn: true,
    hakiLightning: true,
    groundSlam: true,
    motionStyle: 'sky_meteor_drop',
    hitstopKey: 'ultimate',
    range: 11.2,
    fwdSpeed: 14,
    jumpVelY: 14.5,
    defaultAccentCss: '#fde047',
    inputBadge: 'J+J+L+O',
  },
  combo_jjlo_ult: {
    techId: 'combo_jjlo',
    label: 'Heaven-Split Cataclysm',
    baseDamage: 248,
    startupSec: 0.12,
    activeSec: 0.34,
    recoverySec: 0.34,
    knockback: 30,
    launchY: 11.5,
    guardDamage: 100,
    hakiGain: 20,
    hits: 4,
    unblockable: true,
    guardBreak: true,
    superArmor: true,
    burn: true,
    hakiLightning: true,
    groundSlam: true,
    motionStyle: 'sky_meteor_drop',
    hitstopKey: 'ultimate',
    range: 11.2,
    fwdSpeed: 14,
    jumpVelY: 14.5,
    defaultAccentCss: '#fde047',
    inputBadge: 'J+J+L+O',
  },
};

export interface ActiveAttackData {
  contact?: import('./vfx/anime/cast').FlightContact;
  targeted?: { /** Where a running beam turns to. */ aim?:{x:number;z:number}; cast:UltimateCast; ground:number; pulse:number; damageBeat:number; impacted:boolean; controlled:Set<object>; healed?:boolean; driveMotion:boolean; victims:Set<object>; beamSpawned?:boolean; clubLanded?:boolean;
    /** A further press of the R: which plan it belongs to. */ plan?:StepPlan;
    /** An R being held back: how long already, in milliseconds. */ heldMs?:number; enemy?:boolean };
  label: string;
  isSkill: boolean;
  isUltimate: boolean;
  skillSlot?: SkillSlot;
  skillBeat?: SkillBeat;
  /** The move draws itself, this many metres far: no strike pieces on top of it. */
  drawn?: number;
  breath?: BreathShape & { yaw: number };
  /** Straight ahead it strikes this far from the hero, as far as it is drawn. */
  lane?: number;
  energyLinkId?: keyof typeof ENERGY_LINKS;
  skillSpec?: SkillSpec;
  comboMoveId?: ComboMoveId;
  extendedComboId?: string;
  motionStyle: SkillMotionStyle;
  blinkExecuted?: boolean;
  diveExecuted?: boolean;
  damage: number;
  range: number;
  knockback: number;
  launchY: number;
  guardDamage: number;
  hakiGain: number;
  unblockable: boolean;
  guardBreak: boolean;
  superArmor: boolean;
  burn: boolean;
  hakiLightning: boolean;
  groundSlam: boolean;
  groundSlamTriggered: boolean;
  hitstopKey: 'light' | 'heavy' | 'skill' | 'ultimate';
  startupSec: number;
  activeSec: number;
  recoverySec: number;
  elapsed: number;
  hitsRemaining: number;
  hitInterval: number;
  nextHitTime: number;
  didHitEnemy: boolean;
  projectileFired: boolean;
  reflectsProjectiles: boolean;
  limbStretch: 'rightArm' | 'leftArm' | 'bothArms' | 'rightLeg' | 'leftLeg' | 'none';
  strikeSide?: 1 | -1 | 0;
  strikeApexVfxFired?: boolean;
  boundmanLaunchVfxFired?: boolean;
  lastFlurryRingTime?: number;
  lastSkyRingTime?: number;
  isCustomSkill?: boolean;
  steadyCamera?: boolean;
  mouseRoute?: MouseRoute;
  chainVariant?:number;
  mousePreviewReach?: number;
  elasticBeat?: number;
  totalHits?: number;
  multiHitVfxTickIndex?: number;
  isGatlingStorm?: boolean;
  gatlingHitIndex?: number;
  gatlingTotalHits?: number;
  gatlingFinisherTriggered?: boolean;
  lastStormTraumaTime?: number;
  disableComboProration?: boolean;
  remoteImpactPos?: THREE.Vector3;
  /** Empowered basic attack after Q/E: shape data for the engine's target pick. */
  follow?: FollowStrike;
  snakemanHoming?: boolean;
  ultCastId?: number;
}

export interface FighterCallbacks {
  onFloatingText: (
    worldPos: THREE.Vector3,
    text: string,
    color: string,
    scale?: number,
    subtext?: string
  ) => void;
  onBanner: (title: string, subtitle: string, accent: string) => void;
  onCameraZoom: (pos: THREE.Vector3, yaw: number, duration: number, dist?: number) => void;
  onCameraTrauma: (amount: number) => void;
  /** `soft`: transformation flash, a light veil instead of the full-screen scene filter. */
  onImpactFrame: (mode: 'invert' | 'bw', durationMs: number, soft?: boolean) => void;
  onPropImpact: (pos: THREE.Vector3, radius: number, damage: number) => void;
  /** `drawn`: the move shows its own dust and cracks. */
  onGroundImpact?: (pos: THREE.Vector3, scale: number, glowHex: number, drawn?: boolean) => void;
  onTriggerUltimateCinematic?: (
    casterSlot: 1 | 2,
    skillName: string,
    subtitle: string,
    accent: string,
    aimed?: boolean
  ) => void;
  onTriggerTsunami?: (durationSec: number) => void;
  onAwakeningChanged?: (slot: 1 | 2, awakened: boolean) => void;
  onFormChanged?: (slot: 1 | 2) => void;
  onLogInput?: (slot: 1 | 2, keys: string, label: string) => void;
}

const _fwd = new THREE.Vector3();
const DRAWN_AS = { U_neutral: 'Q', W_U: 'WQ', S_U: 'SQ', I_neutral: 'E', W_I: 'WE', S_I: 'SE', O_ult: 'R' } as const;
/** Takes every call and draws nothing. */
const NO_VFX = new Proxy({} as VFXManager, { get: () => () => undefined });
const _tmpOrigin = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpShotDir = new THREE.Vector3();
const _tmpImpact = new THREE.Vector3();
/** Where the hand is while no attack runs. */
const REST_HAND = { limbStretch: 'none', strikeSide: 1, motionStyle: 'standard', range: 4 } as unknown as ActiveAttackData;
const _tossTurn = new THREE.Quaternion();
const _tossEuler = new THREE.Euler();
const _tmpCrack = new THREE.Vector3();
const _tmpDrawn = new THREE.Vector3();
const _tmpAuraPos = new THREE.Vector3();
const _tmpAuraVel = new THREE.Vector3();
const _footstepDustOpts = {
  color: 0xe7e5e4,
  startScale: 0.2,
  endScale: 0.56,
  maxLife: 0.25,
  vel: _tmpAuraVel,
  opacity: 0.22,
};
const _gear5WheelDustOpts = {
  color: 0xffffff,
  startScale: 0.30,
  endScale: 0.88,
  maxLife: 0.32,
  vel: _tmpAuraVel,
  opacity: 0.54,
};
const _landingDustOpts = {
  color: 0xe7e5e4,
  startScale: 0.28,
  endScale: 0.68,
  maxLife: 0.26,
  vel: _tmpAuraVel,
  opacity: 0.24,
};
const _tmpSkyOrigin = new THREE.Vector3();
const _tmpDownDir = new THREE.Vector3();
const _tmpJawOrigin = new THREE.Vector3();
const _tmpPreviewTarget = new THREE.Vector3();
const _tmpAirPopPos = new THREE.Vector3();
const _tmpAirPopDir = new THREE.Vector3();
const _tmpAirPopQuat = new THREE.Quaternion();
const _axisY = new THREE.Vector3(0, 1, 0);
const SKILL_SLOTS: readonly SkillSlot[] = [
  'U_neutral',
  'W_U',
  'S_U',
  'I_neutral',
  'W_I',
  'S_I',
  'O_ult',
];

export function classifySkillMotionStyle(
  charId: CharacterSpec['id'],
  formIndex: number,
  subMode: Gear4SubMode,
  slot: SkillSlot | undefined,
  condId: ConditionalSkillId | undefined,
  skill: SkillSpec,
  formId?: string
): SkillMotionStyle {
  const cid = charId as string;
  const t = skill.type;
  const nm = skill.name.toLowerCase();

  if (cid === 'luffy' || cid === 'luffy_post_ts') {
    const isG5 =
      formId === 'luffy_gear5' ||
      (cid === 'luffy' && formIndex === 4) ||
      (cid === 'luffy_post_ts' && formIndex === 4);
    const isG4 =
      formId === 'luffy_gear4' ||
      (cid === 'luffy' && formIndex === 3) ||
      (cid === 'luffy_post_ts' && formIndex === 3);
    const isG3 =
      formId === 'luffy_gear3' ||
      formId === 'luffy_pre_ts_gear3' ||
      (cid === 'luffy' && formIndex === 2) ||
      (cid === 'luffy_post_ts' && formIndex === 2);
    const isG2OrRedHawk =
      formId === 'luffy_gear2' ||
      formId === 'luffy_pre_ts_gear2' ||
      formId === 'luffy_post_ts_redhawk' ||
      formIndex === 1;

    if (
      (cid === 'luffy' && formIndex === 0 && slot === 'O_ult') ||
      nm.includes('gomu gomu no storm')
    ) {
      return 'storm_spiral'; // Gomu Gomu no Storm (Alabasta upward spiral barrage!)
    }
    if (
      (isG3 && cid === 'luffy' && slot === 'O_ult') ||
      (cid === 'luffy_post_ts' && formIndex === 1 && slot === 'O_ult')
    ) {
      return 'gatling_storm'; // Elephant Roc Gatling / Roc Gatling Overdrive!
    }
    if (isG3 && cid === 'luffy_post_ts' && slot === 'O_ult') return 'twin_bazooka';
    if (slot === 'U_neutral' || t.includes('gatling')) return 'gatling_storm';
    if (condId === 'P_desperation') return 'spin_tornado';
    if (condId === 'Y_awakened') return 'thumb_blow_giant';
    if (condId === 'F_finisher') return 'twin_bazooka';

    if (isG4 && subMode === 'boundman' && slot && slot !== 'O_ult') {
      if (slot === 'W_U') return 'corkscrew_rifle';
      if (slot === 'S_U') return 'twin_bazooka';
      if (slot === 'I_neutral') return 'ground_slam';
      if (slot === 'W_I') return 'sky_meteor_drop';
      if (slot === 'S_I') return 'giant_leg_axe';
    }

    if (isG3) {
      // Gear 3 (Bone Balloon) canonical moveset
      if (slot === 'W_U') return 'thumb_blow_giant'; // Elephant Gun
      if (slot === 'S_U') return 'giant_leg_axe'; // Gigant Axe
      if (slot === 'S_I') return 'thumb_blow_corkscrew'; // Gigant Rifle
      if (slot === 'I_neutral') return 'twin_bazooka'; // Grizzly Magnum
      if (slot === 'W_I') return 'sky_meteor_drop'; // Thor Elephant Gun
    }

    if (slot === 'O_ult') {
      if (isG5) return 'sky_meteor_drop'; // Bajrang Gun descending from the heavens
      if (isG4 && subMode === 'boundman') return 'sky_meteor_drop'; // Episode 733 Diagonal Sky-Dive King Kong Gun
      if (isG4 && subMode === 'snakeman') return 'corkscrew_rifle'; // King Cobra
      if (cid === 'luffy' && isG2OrRedHawk) return 'soru_blink'; // Jet Shell Overdrive
      return 'thumb_blow_giant'; // Red Roc, Gigant Jet Shell
    }

    if (t === 'gear5_bajrang_sky_ult') return 'sky_meteor_drop';
    if (t === 'gear5_mole_pistol') return 'ground_slam';
    if (t === 'gear5_gigant_stomp') return 'giant_leg_axe';
    if (t === 'white_star_gun_indent') return 'corkscrew_rifle';
    if (t === 'gear5_dawn_whip_spin' || t === 'gear5_dawn_whip_tornado') return 'spin_tornado';
    if (t === 'gear5_kaminari_throw_lightning') return 'sky_meteor_drop';
    if (nm.includes('thor elephant')) return 'sky_meteor_drop';
    if (nm.includes('elephant gun')) return 'thumb_blow_giant';
    if (nm.includes('grizzly magnum')) return 'twin_bazooka';
    if (nm.includes('white star gun') || nm.includes('roc rifle')) return 'corkscrew_rifle';
    if (
      nm.includes('gigant stomp') ||
      nm.includes('hawk stamp') ||
      nm.includes('roc stamp') ||
      nm.includes('rhino schneider') ||
      t.includes('stretch_kick') ||
      (nm.includes('stamp') && !isG2OrRedHawk)
    ) {
      return 'giant_leg_axe';
    }

    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink';
    if (t.includes('rocket') || t.includes('dropkick')) return 'rocket_slingshot';
    if (t.includes('whip') || skill.spin) return 'spin_tornado';
    if (t.includes('axe') || t.includes('stomp') || (t.includes('stamp') && !isG2OrRedHawk)) {
      return 'giant_leg_axe';
    }
    if (t.includes('jet_aerial_stamp')) return 'sky_meteor_drop';
    if (t.includes('kaminari') || t.includes('throw_lightning')) return 'sky_meteor_drop';
    if (t.includes('bazooka') || t.includes('palm') || t.includes('twin') || t.includes('bounce_wall')) {
      return 'twin_bazooka';
    }
    if (
      t.includes('rifle') ||
      t.includes('red_hawk') ||
      t.includes('kong_gun') ||
      t.includes('snakeman_jet_culverin') ||
      t.includes('snakeman_hydra') ||
      t.includes('conqueror_ground_slam')
    ) {
      return 'corkscrew_rifle';
    }
    if (t.includes('python') || t.includes('cannon') || t.includes('compressed')) {
      return 'corkscrew_rifle';
    }
    if (t.includes('conqueror_dash_punch')) return 'thunder_bagua_blitz';
    return 'standard';
  }

  if (cid === 'zoro' || cid === 'zoro_pre_ts') {
    if (condId === 'P_desperation') return 'thunder_bagua_blitz';
    if (condId === 'Y_awakened') return 'roar_mouth_beam';
    if (condId === 'F_finisher') return 'thunder_bagua_blitz';
    if (slot === 'O_ult') {
      return 'sword_iaido_ult';
    }

    if (t.includes('iaijutsu') || t.includes('counter_slash') || t.includes('soru') || t.includes('teleport')) {
      return 'soru_blink';
    }
    if (t.includes('tornado') || t.includes('vortex') || skill.spin) return 'spin_tornado';
    if (t.includes('gatling') || t.includes('nine_slash')) return 'gatling_storm';
    if (t.includes('cross_dash') || t.includes('dead_mans_game') || t.includes('flame_cross') || t.includes('dash_punch')) {
      return 'thunder_bagua_blitz';
    }
    if (t.includes('conqueror_dragon_slash') || nm.includes('dragon damnation')) {
      return 'sky_meteor_drop';
    }
    if (t.includes('ground_eruption') || t.includes('ground_slam')) return 'sky_meteor_drop';
    if (
      t.includes('crescent') ||
      t.includes('wave') ||
      t.includes('green_arc') ||
      t.includes('dragon_slash') ||
      t.includes('wind_blades') ||
      t.includes('air_pressure')
    ) {
      return 'roar_mouth_beam';
    }
    return 'overhead_cleave';
  }

  if (cid === 'sanji' || cid === 'sanji_pre_ts') {
    if (condId === 'P_desperation') return 'flurry_kick_ult';
    if (condId === 'Y_awakened') return cid === 'sanji' ? 'sky_summon_ult' : 'thunder_bagua_blitz';
    if (condId === 'F_finisher') return 'sky_meteor_drop';
    if (slot === 'O_ult') {
      return 'flurry_kick_ult';
    }

    if (cid === 'sanji_pre_ts') {
      if (slot === 'U_neutral') return 'flurry_kick';
      if (slot === 'W_U') return 'combo_lunge_pierce';
      if (slot === 'S_U') return 'handstand_spin';
      if (slot === 'I_neutral') return 'thunder_bagua_blitz';
      if (slot === 'W_I') return 'sky_meteor_drop';
    } else if (cid === 'sanji') {
      if (formIndex <= 0 || formId === 'sanji_base') {
        if (slot === 'U_neutral') return 'spin_sweep';
        if (slot === 'W_U') return 'combo_lunge_pierce';
        if (slot === 'S_U') return 'handstand_spin';
        if (slot === 'I_neutral') return 'vertical_split_kick';
        if (slot === 'W_I') return 'sky_meteor_drop';
        if (slot === 'S_I') return 'giant_leg_axe';
      } else if (formIndex === 1 || formId === 'sanji_diable') {
        if (slot === 'U_neutral') return 'flurry_kick';
        if (slot === 'W_U') return 'thunder_bagua_blitz';
        if (slot === 'S_U') return 'spin_sweep';
        if (slot === 'I_neutral') return 'giant_leg_axe';
        if (slot === 'W_I') return 'sky_meteor_drop';
      } else {
        if (slot === 'U_neutral') return 'flurry_kick';
        if (slot === 'W_U') return 'soru_blink';
        if (slot === 'S_U') return 'handstand_spin';
        if (slot === 'I_neutral') return 'spin_sweep';
        if (slot === 'W_I') return 'sky_meteor_drop';
      }
    }

    if (slot === 'S_I') {
      return t.includes('sky_dive') ? 'sky_meteor_drop' : 'vertical_split_kick';
    }

    if (t.includes('invisible_teleport') || t.includes('soru') || t.includes('teleport')) {
      return 'soru_blink';
    }
    if (t.includes('grill_shot') || t.includes('grill_cross')) {
      return 'thunder_bagua_blitz';
    }
    if (t.includes('flurry_fire_kicks')) {
      return 'flurry_kick';
    }
    if (t.includes('inferno_burst')) {
      return 'sky_summon_ult';
    }
    if (
      t.includes('handstand') ||
      t.includes('fire_vortex') ||
      (skill.spin && slot === 'S_U')
    ) {
      return 'handstand_spin';
    }
    if (
      t.includes('aerial') ||
      t.includes('meteor') ||
      t.includes('blue_inferno') ||
      t.includes('ground_slam') ||
      nm.includes('concasse')
    ) {
      return 'sky_meteor_drop';
    }
    if (
      t.includes('blazing_dash') ||
      t.includes('dash_kick') ||
      t.includes('dash_flurry') ||
      t.includes('dash_punch') ||
      nm.includes('flambage')
    ) {
      return 'thunder_bagua_blitz';
    }
    if (
      t.includes('vertical') ||
      t.includes('neck_kick') ||
      nm.includes('anti-manner')
    ) {
      return 'vertical_split_kick';
    }
    return 'flurry_kick';
  }

  if (cid === 'kaido') {
    const isDragon = formId === 'kaido_dragon' || formIndex === 1;
    const isHybrid = formId === 'kaido_hybrid' || formIndex === 2;
    if (condId === 'P_desperation') return 'spin_tornado';
    if (condId === 'Y_awakened') return 'thunder_bagua_blitz';
    if (condId === 'F_finisher') return 'sky_meteor_drop';
    if (slot === 'O_ult') {
      if (isDragon || formId === 'kaido_flamedragon' || formIndex >= 3) {
        return 'beam_cast_ult'; // Azure Dragon & Flame Dragon: Colossal Kamehameha Bolo Breath!
      }
      return 'ground_slam_ult'; // Base / Hybrid earth-shattering Conqueror slam!
    }

    if (t.includes('counter_slam')) return 'soru_blink';
    if (
      t.includes('lightning_dash') ||
      t.includes('magma_ram') ||
      t.includes('conqueror_crush') ||
      t.includes('dragon_swoop') ||
      t.includes('kanabo_flurry')
    ) {
      return 'thunder_bagua_blitz';
    }
    if (
      t.includes('aerial_kanabo') ||
      t.includes('sky_magma') ||
      t.includes('ground_slam') ||
      nm.includes('ragnaraku')
    ) {
      return 'sky_meteor_drop';
    }
    if (t.includes('tornado') || t.includes('tail_whirlwind') || t.includes('colossal_fire_arc') || skill.spin) {
      return 'spin_tornado';
    }
    if (
      t.includes('beam') ||
      t.includes('breath') ||
      t.includes('cannon') ||
      t.includes('wind_blades') ||
      t.includes('wind_scythes') ||
      (isDragon && t.includes('crescent'))
    ) {
      return 'roar_mouth_beam';
    }
    return isDragon ? 'roar_mouth_beam' : 'overhead_cleave';
  }

  if (cid === 'loki_elbaf') {
    if (condId === 'P_desperation') return formIndex >= 2 ? 'beam_cast_ult' : 'sky_meteor_drop';
    if (condId === 'Y_awakened') return 'thunder_bagua_blitz';
    if (condId === 'F_finisher') return 'sky_meteor_drop';
    if (slot === 'O_ult') {
      if (formIndex===0) return 'ground_slam_ult';
      if (formIndex===1) return 'thunder_bagua_blitz';
      return formIndex===2 ? 'spin_tornado' : 'beam_cast_ult';
    }
    if (t.includes('gatling')) return 'gatling_storm';
    if (t.includes('lightning_dash') || t.includes('dash_punch') || t.includes('blitz')) {
      return 'thunder_bagua_blitz';
    }
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) {
      return 'spin_tornado';
    }
    if (t.includes('sky_magma') || t.includes('ground_slam')) {
      return 'sky_meteor_drop';
    }
    if (t.includes('ground_eruption') || t.includes('heavy_breaker')) {
      return 'ground_slam';
    }
    if (t.includes('beam') || t.includes('breath')) {
      return 'roar_mouth_beam';
    }
    if (t.includes('throw_lightning')) {
      return formIndex >= 1 ? 'beam_cast' : 'overhead_cleave';
    }
    return 'overhead_cleave';
  }

  // Signature Motion Styles for New Era & Arc Legends (string-typed so union timing never blocks)
  if (cid === 'enel_god') {
    if (slot === 'O_ult' || condId === 'P_desperation') return 'sky_summon_ult'; // Mamaragan / Raigo / 200M Volt Amaru
    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink'; // Goro Goro Lightning Blink
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) return 'spin_tornado'; // Kari / Storm Vortex
    if (t.includes('throw_lightning') || t.includes('dragon_slash') || t.includes('beam')) return 'roar_mouth_beam'; // Hino / Kiten / Julungul
    if (t.includes('ground_slam')) return 'sky_meteor_drop'; // El Thor
    if (t.includes('gatling')) return 'gatling_storm'; // Sango / Thunder Drum Volley
    return 'overhead_cleave';
  }

  if (cid === 'katakuri_mochi') {
    if (slot === 'O_ult' || condId === 'P_desperation') {
      return 'ground_slam_ult';
    }
    if (t.includes('gatling')) return 'gatling_storm'; // Yanagi Mochi / Chikara Gatling
    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink'; // Future-Sight Slip
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) return 'spin_tornado'; // Zangiri / Donut Wheel
    if (t.includes('compressed_cannon') || nm.includes('muso donuts') || nm.includes('chikara')) return 'twin_bazooka';
    if (t.includes('red_hawk') || nm.includes('yaki mochi')) return 'corkscrew_rifle';
    if (t.includes('dragon_slash') || nm.includes('mogura')) return 'thunder_bagua_blitz';
    if (t.includes('ground_slam')) return 'sky_meteor_drop';
    return 'overhead_cleave';
  }

  if (cid === 'chopper_monster' || cid === 'chopper_pre_ts') {
    if (slot === 'O_ult' || condId === 'P_desperation') {
      return formIndex >= 2 ? 'ground_slam_ult' : formIndex === 1 ? 'thunder_bagua_blitz' : 'gatling_storm';
    }
    if (t.includes('gatling')) return formIndex === 0 ? 'flurry_kick' : 'gatling_storm'; // Kung-Fu Jugon -> Cloven Palm Gatling
    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink'; // Walk Point / Horn Tunnel
    if (t.includes('wide_sweep') || t.includes('tornado') || skill.spin) return 'spin_tornado'; // Guard Point / Roar
    if (t.includes('cannon_beam') || nm.includes('kokutei') || nm.includes('palme')) return 'twin_bazooka';
    if (t.includes('ground_slam')) return 'sky_meteor_drop';
    if (t.includes('dash_punch') || t.includes('blitz')) return 'thunder_bagua_blitz';
    return 'overhead_cleave';
  }

  if (cid === 'fujitora_gravity') {
    if (slot === 'O_ult' || condId === 'P_desperation') return 'sky_summon_ult'; // Tengai Shinsei Meteor summon!
    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink'; // Shikomizue Iai Gravity Step
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) return 'spin_tornado'; // Gravity Repulsion Dome
    if (t.includes('dragon_slash') || t.includes('crescent') || nm.includes('moko')) return 'roar_mouth_beam'; // Fierce Tiger Wave
    if (t.includes('ground_slam') || t.includes('fire_kick_rain') || nm.includes('meteor')) return 'sky_meteor_drop';
    if (t.includes('gatling')) return 'gatling_storm';
    return 'overhead_cleave';
  }

  if (cid === 'magellan_venom') {
    if (slot === 'O_ult' || condId === 'P_desperation') return 'beam_cast_ult'; // Hydra Flood / Jigoku no Shinpan
    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink'; // Venom Road
    if (t.includes('dragon_slash') || t.includes('fire_kick_rain') || nm.includes('hydra')) return 'roar_mouth_beam';
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) return 'spin_tornado'; // Doku Gumo / Corrosive Nova
    if (t.includes('ground_slam')) return 'sky_meteor_drop'; // Doku Fugu / Shinpan
    if (t.includes('gatling')) return 'gatling_storm';
    return 'overhead_cleave';
  }

  if (cid === 'sengoku_buddha') {
    if (slot === 'O_ult' || condId === 'P_desperation') return 'ground_slam_ult'; // Daibutsu Golden Shockwave!
    if (t.includes('cannon_beam') || nm.includes('palm') || nm.includes('chưởng')) return 'twin_bazooka';
    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink';
    if (t.includes('wide_sweep') || t.includes('tornado') || skill.spin) return 'spin_tornado';
    if (t.includes('ground_slam')) return 'sky_meteor_drop';
    if (t.includes('dash_punch') || t.includes('blitz')) return 'thunder_bagua_blitz';
    if (t.includes('gatling')) return 'gatling_storm';
    return 'twin_bazooka';
  }

  if (cid === 'ace_flame') {
    if (slot === 'O_ult' || condId === 'P_desperation') return 'sky_summon_ult'; // Dai Enkai: Entei!
    if (t.includes('red_hawk') || nm.includes('hiken')) return 'corkscrew_rifle'; // Fire Fist Hiken
    if (t.includes('fire_kick_rain') || t.includes('gatling') || nm.includes('higan')) return 'gatling_storm'; // Higan / Hotarubi
    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink'; // Mera Flame Jet
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) return 'spin_tornado'; // Hibashira / Enjomo
    if (t.includes('grill_cross') || t.includes('compressed_cannon')) return 'twin_bazooka'; // Jujika / Hidaruma
    if (t.includes('ground_slam')) return 'sky_meteor_drop';
    if (t.includes('dash_punch')) return 'thunder_bagua_blitz';
    return 'corkscrew_rifle';
  }

  if (cid === 'blackbeard_dark') {
    if (slot === 'O_ult' || condId === 'P_desperation') return 'ground_slam_ult'; // Black Hole / Dual Yami & Gura!
    if (t.includes('compressed_dash') || t.includes('cannon_beam') || t.includes('compressed_cannon')) {
      return 'twin_bazooka'; // Kurouzu Pull + Gura Air-Crack / Dual Quake
    }
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) return 'spin_tornado'; // Yami Mire / Vortex
    if (t.includes('ground_slam')) return 'sky_meteor_drop';
    if (t.includes('gatling')) return 'gatling_storm';
    return 'overhead_cleave';
  }

  if (cid === 'smoker_white') {
    if (slot === 'O_ult' || condId === 'P_desperation') return 'beam_cast_ult'; // White Out Sea-Prism Takedown
    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink'; // Moku Moku Smoke Phase
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) return 'spin_tornado'; // White Vine
    if (t.includes('beam') || t.includes('wave') || t.includes('cannon') || nm.includes('white blow') || nm.includes('white snake')) {
      return 'roar_mouth_beam';
    }
    if (t.includes('dash') || t.includes('blitz') || nm.includes('jitte')) return 'thunder_bagua_blitz';
    if (t.includes('ground_slam')) return 'sky_meteor_drop';
    if (t.includes('gatling')) return 'gatling_storm';
    return 'overhead_cleave';
  }

  if (cid === 'rayleigh_dark') {
    if (slot === 'O_ult' || condId === 'P_desperation') {
      return 'sword_iaido_ult';
    }
    if (t.includes('soru') || t.includes('teleport') || t.includes('iaijutsu')) return 'soru_blink';
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) return 'spin_tornado';
    if (t.includes('beam') || t.includes('wave') || t.includes('crescent') || t.includes('cannon') || t.includes('dragon_slash')) {
      return 'roar_mouth_beam'; // Internal Destruction Ryuo Palm / Slash Wave
    }
    if (t.includes('dash') || t.includes('blitz')) return 'thunder_bagua_blitz';
    if (t.includes('ground_slam')) return 'sky_meteor_drop';
    if (t.includes('gatling')) return 'gatling_storm';
    return 'overhead_cleave';
  }

  if (cid === 'nami_pre_ts') {
    if (slot === 'O_ult' || condId === 'P_desperation') return 'sky_summon_ult'; // Thunderlance Tempo!
    if (t.includes('soru') || t.includes('teleport') || nm.includes('mirage')) return 'soru_blink';
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin || nm.includes('cyclone')) return 'spin_tornado';
    if (t.includes('throw_lightning') || t.includes('beam') || t.includes('wave')) return 'roar_mouth_beam';
    if (t.includes('ground_slam')) return 'sky_meteor_drop';
    if (t.includes('gatling')) return 'gatling_storm';
    return 'overhead_cleave';
  }

  if (cid === 'usopp_sogeking') {
    if (slot === 'O_ult' || condId === 'P_desperation') return 'beam_cast_ult'; // Sogeking Firebird Star!
    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink';
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) return 'spin_tornado';
    if (t.includes('ground_slam') || nm.includes('hammer')) return 'overhead_cleave'; // Usopp Pound Hammer!
    if (t.includes('gatling')) return 'gatling_storm';
    return 'roar_mouth_beam';
  }

  if (cid === 'robin_pre_ts') {
    if (slot === 'O_ult' || condId === 'P_desperation') return 'sky_summon_ult'; // Cien Fleur: Clutch!
    if (t.includes('gatling')) return 'gatling_storm';
    if (t.includes('soru') || t.includes('teleport') || nm.includes('wing')) return 'soru_blink';
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) return 'spin_tornado';
    if (t.includes('ground_slam') || nm.includes('stomp')) return 'sky_meteor_drop';
    return 'twin_bazooka';
  }

  if (cid === 'franky_pre_ts') {
    if (slot === 'O_ult' || condId === 'P_desperation') return 'beam_cast_ult'; // Max Cola Coup de Vent!
    if (t.includes('cannon') || nm.includes('coup de vent') || nm.includes('weapons left')) return 'twin_bazooka';
    if (t.includes('beam') || nm.includes('fresh fire')) return 'roar_mouth_beam';
    if (t.includes('rocket') || nm.includes('strong right')) return 'rocket_slingshot';
    if (t.includes('ground_slam')) return 'sky_meteor_drop';
    if (t.includes('gatling')) return 'gatling_storm';
    return 'twin_bazooka';
  }

  if (cid === 'brook_pre_ts') {
    if (slot === 'O_ult' || condId === 'P_desperation') {
      return 'sword_iaido_ult'; // Yahazu Giri Three-Pace Hum!
    }
    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink';
    if (t.includes('tornado') || t.includes('wide_sweep') || skill.spin) return 'spin_tornado';
    if (t.includes('beam') || t.includes('wave') || t.includes('crescent')) return 'roar_mouth_beam';
    if (t.includes('gatling')) return 'gatling_storm';
    return 'thunder_bagua_blitz';
  }

  // Whitebeard, Marco, Doflamingo & Remaining Commercial Roster Fighters
  const arch = FIGHTER_CATALOG[charId]?.visual.rigArchetype ?? 'luffy';
  const isSwordsmanHero =
    cid === 'shanks_crimson' ||
    cid === 'roger_king' ||
    cid === 'law_surgeon' ||
    cid === 'brook_soul' ||
    arch === 'zoro';
  const isSkySummonerHero =
    cid === 'nami_storm' ||
    cid === 'aokiji_frost' ||
    cid === 'kizaru_light' ||
    cid === 'doflamingo_string' ||
    cid === 'robin_bloom';
  const isBeamCasterHero =
    cid === 'franky_cyborg' || cid === 'usopp_snipe' || cid === 'boa_empress';

  if (slot === 'O_ult' || condId === 'P_desperation' || t.includes('island_scale_ult') || t.includes('awakened_island_ult') || t.includes('sovereign_slash_ult') || t.includes('maser_cannon_ult')) {
    if (t === 'bigmom_awakened_sovereign_slash_ult') return 'sword_iaido_ult';
    if (t === 'bigmom_napoleon_cleave_ult') return 'sword_iaido_ult';
    if (isSwordsmanHero) return 'sword_iaido_ult';
    if (arch === 'sanji') return 'flurry_kick_ult';
    if (isSkySummonerHero) return 'sky_summon_ult';
    if (isBeamCasterHero) return 'beam_cast_ult';
    return 'ground_slam_ult';
  }
  if (t.includes('gatling')) {
    return arch === 'sanji' ? 'flurry_kick' : 'gatling_storm';
  }
  if (t.includes('soru') || t.includes('teleport')) return 'soru_blink';
  if (t.includes('wide_sweep') || t.includes('tornado')) return 'spin_tornado';
  if (t.includes('dash_punch') || t.includes('blitz')) return 'thunder_bagua_blitz';
  if (t.includes('ground_slam')) return 'sky_meteor_drop';
  if (t.includes('beam') || t.includes('wave') || t.includes('crescent') || t.includes('dragon_slash')) return 'roar_mouth_beam';
  return arch === 'sanji' ? 'vertical_split_kick' : isSwordsmanHero ? 'sword_slash' : 'overhead_cleave';
}

export function resolveMotionStyle(
  style: SkillMotionStyle | undefined,
  opts: { isSkillOrUlt: boolean; isSword: boolean; isKicker: boolean; isUlt?: boolean }
): string {
  const s = style ?? 'standard';
  if (!opts.isSkillOrUlt && s === 'standard') {
    return 'standard';
  }
  switch (s) {
    case 'combo_jab_right':
    case 'combo_hook_left':
    case 'combo_uppercut':
    case 'combo_spin_backfist':
    case 'combo_flurry_barrage':
    case 'combo_apex_smash':
    case 'combo_sweep_low':
    case 'combo_lunge_pierce':
      return s;
    case 'gatling_storm':
      return 'gatling_storm';
    case 'storm_spiral':
      return 'storm_spiral';
    case 'twin_bazooka':
    case 'rocket_slingshot':
      return 'twin_bazooka';
    case 'thumb_blow_giant':
      return 'thumb_blow_giant';
    case 'thumb_blow_corkscrew':
    case 'corkscrew_rifle':
      return 'thumb_blow_corkscrew';
    case 'giant_leg_axe':
      return 'giant_leg_axe';
    case 'sky_meteor_drop':
      return 'sky_meteor_drop';
    case 'handstand_spin':
      return 'handstand_spin';
    case 'vertical_split_kick':
      return 'vertical_split_kick';
    case 'flurry_kick':
      return opts.isUlt ? 'flurry_kick_ult' : 'flurry_kick';
    case 'flurry_kick_ult':
      return 'flurry_kick_ult';
    case 'soru_blink':
      return 'soru_blink';
    case 'thunder_bagua_blitz':
      return 'thunder_bagua_blitz';
    case 'spin_sweep':
    case 'spin_tornado':
      return 'spin_sweep';
    case 'sword_iaido':
      return opts.isUlt ? 'sword_iaido_ult' : 'sword_iaido';
    case 'sword_iaido_ult':
      return 'sword_iaido_ult';
    case 'sword_slash':
      return 'sword_slash';
    case 'overhead_cleave':
      return 'overhead_cleave';
    case 'beam_cast':
      return opts.isUlt ? 'beam_cast_ult' : 'beam_cast';
    case 'beam_cast_ult':
      return 'beam_cast_ult';
    case 'roar_mouth_beam':
      if (opts.isUlt) return 'beam_cast_ult';
      return opts.isSword ? 'sword_slash' : 'beam_cast';
    case 'sky_summon_ult':
      return 'sky_summon_ult';
    case 'ground_slam':
      return opts.isUlt ? 'ground_slam_ult' : 'ground_slam';
    case 'ground_slam_ult':
      return 'ground_slam_ult';
    default:
      if (opts.isUlt) {
        return opts.isSword
          ? 'sword_iaido_ult'
          : opts.isKicker
            ? 'flurry_kick_ult'
            : 'ground_slam_ult';
      }
      return opts.isSword ? 'sword_slash' : opts.isKicker ? 'flurry_kick' : 'overhead_cleave';
  }
}

export function resolveDefaultStrikeSideForStyle(style: SkillMotionStyle): 1 | -1 | 0 {
  switch (style) {
    case 'combo_jab_right':
    case 'combo_uppercut':
    case 'combo_spin_backfist':
    case 'combo_lunge_pierce':
    case 'sword_iaido':
    case 'sword_iaido_ult':
    case 'sword_slash':
    case 'thunder_bagua_blitz':
    case 'soru_blink':
    case 'corkscrew_rifle':
    case 'thumb_blow_giant':
    case 'thumb_blow_corkscrew':
    case 'giant_leg_axe':
    case 'vertical_split_kick':
      return 1;
    case 'combo_hook_left':
    case 'combo_sweep_low':
    case 'spin_sweep':
      return -1;
    case 'combo_flurry_barrage':
    case 'combo_apex_smash':
    case 'gatling_storm':
    case 'storm_spiral':
    case 'twin_bazooka':
    case 'rocket_slingshot':
    case 'sky_meteor_drop':
    case 'handstand_spin':
    case 'spin_tornado':
    case 'roar_mouth_beam':
    case 'beam_cast':
    case 'beam_cast_ult':
    case 'overhead_cleave':
    case 'ground_slam':
    case 'ground_slam_ult':
    case 'flurry_kick':
    case 'flurry_kick_ult':
    case 'sky_summon_ult':
    default:
      return 0;
  }
}

export function resolveComboMoveChoreography(
  moveId: ComboMoveId,
  opts: {
    fighterId: string;
    isSword: boolean;
    isKicker: boolean;
    isLuffy: boolean;
  }
): { motionStyle: SkillMotionStyle; strikeSide: 1 | -1 | 0 } {
  const isLoki = opts.fighterId === 'loki_elbaf';
  switch (moveId) {
    case 'light_1':
    case 'air_light_1':
      return { motionStyle: 'combo_jab_right', strikeSide: 1 };
    case 'light_2':
    case 'air_light_2':
      return { motionStyle: 'combo_hook_left', strikeSide: -1 };
    case 'light_3_rush':
      // Loki: L->R forehand cleave -> R->L backhand sweep -> Rising Uppercut -> Overhead Meteor Slam!
      // Others: 360° spinning backfist / spinning heel kick / whirlwind slash!
      return isLoki
        ? { motionStyle: 'combo_uppercut', strikeSide: 1 }
        : { motionStyle: 'combo_spin_backfist', strikeSide: 1 };
    case 'light_4_finisher':
      if (isLoki) return { motionStyle: 'combo_apex_smash', strikeSide: 0 };
      if (opts.isKicker) return { motionStyle: 'vertical_split_kick', strikeSide: 0 };
      if (opts.isSword) return { motionStyle: 'overhead_cleave', strikeSide: 0 };
      if (opts.isLuffy) return { motionStyle: 'twin_bazooka', strikeSide: 0 };
      return { motionStyle: 'combo_uppercut', strikeSide: 0 };
    case 'light_5_flurry':
      return { motionStyle: 'combo_flurry_barrage', strikeSide: 0 };
    case 'light_6_apex':
      return { motionStyle: 'combo_apex_smash', strikeSide: 0 };
    case 'light_7_gatling':
      return {
        motionStyle: opts.isKicker
          ? 'flurry_kick'
          : opts.isLuffy
            ? 'gatling_storm'
            : 'combo_flurry_barrage',
        strikeSide: 0,
      };
    case 'heavy_1':
      return {
        motionStyle: isLoki
          ? 'combo_hook_left'
          : opts.isSword
            ? 'sword_slash'
            : 'combo_hook_left',
        strikeSide: -1,
      };
    case 'heavy_2_smash':
    case 'air_meteor_slam':
    case 'haki_charged_unblockable':
      return { motionStyle: 'combo_apex_smash', strikeSide: 0 };
    case 'sky_launcher':
      return { motionStyle: 'combo_uppercut', strikeSide: 1 };
    case 'guard_crusher':
    case 'advancing_breaker':
    case 'soru_dash_strike':
      return { motionStyle: 'combo_lunge_pierce', strikeSide: 1 };
    case 'rising_counter_sweep':
      return { motionStyle: 'combo_sweep_low', strikeSide: -1 };
    case 'guard_counter':
      return {
        motionStyle: opts.isSword ? 'sword_iaido' : 'combo_lunge_pierce',
        strikeSide: 1,
      };
    case 'combo_jju_burst':
      return {
        motionStyle: isLoki ? 'combo_lunge_pierce' : 'twin_bazooka',
        strikeSide: 0,
      };
    case 'combo_jjji_storm':
      return {
        motionStyle: isLoki ? 'combo_flurry_barrage' : 'spin_tornado',
        strikeSide: 0,
      };
    case 'combo_jlu_meteor':
      return { motionStyle: 'sky_meteor_drop', strikeSide: 0 };
    case 'combo_jji_pierce':
      return { motionStyle: 'combo_lunge_pierce', strikeSide: 1 };
    case 'combo_jjju_cyclone':
      return { motionStyle: 'spin_tornado', strikeSide: 0 };
    case 'combo_wjju_rave':
      return {
        motionStyle: opts.isKicker ? 'vertical_split_kick' : 'combo_uppercut',
        strikeSide: 1,
      };
    case 'combo_sjji_sweep':
      return {
        motionStyle: opts.isKicker ? 'handstand_spin' : 'combo_sweep_low',
        strikeSide: -1,
      };
    default:
      return { motionStyle: 'combo_jab_right', strikeSide: 1 };
  }
}

/** Which of the six strokes of its style a hero uses for an empowered strike. */
const CHAIN_STROKE: Record<FollowKind, number> = { reach: 0, cleave: 1, wave: 4, pierce: 0, nova: 3, spin: 3, burst: 5, slam: 4, shadow: 2, chain: 5, dash: 0,
  return: 2, field: 5, boomerang: 4, hook: 0, ricochet: 3, echo: 1, swap: 2, guard: 1 };
/** How far a seed can be planted. */
const SEED_REACH = 9;
const _chainAim = new THREE.Vector3();
/** A chain on Q or E between its first press and its last. */
export interface OpenChain {
  first: FollowUpSpec;
  step: number;
  charges: number;
  untilMs: number;
  refreshed: boolean;
  /** Where it began, and where its seed or double waits. */
  home: FollowPoint;
  anchor: FollowPoint | null;
  path: FollowPoint[] | null;
  /** The engine has drawn the anchor and told the others. */
  shown: boolean;
}

const CHAIN_MOTIONS: Record<(typeof HERO_STROKES)[keyof typeof HERO_STROKES][0], readonly SkillMotionStyle[]> = {
  blade: ['sword_iaido', 'sword_slash', 'overhead_cleave', 'spin_sweep', 'sword_iaido_ult', 'combo_lunge_pierce'],
  fist: ['combo_lunge_pierce', 'combo_spin_backfist', 'combo_uppercut', 'combo_flurry_barrage', 'combo_apex_smash', 'twin_bazooka'],
  kick: ['vertical_split_kick', 'spin_sweep', 'handstand_spin', 'flurry_kick', 'spin_tornado', 'flurry_kick_ult'],
  tide: ['twin_bazooka', 'spin_sweep', 'storm_spiral', 'combo_flurry_barrage', 'ground_slam', 'beam_cast'],
  shot: ['beam_cast', 'combo_sweep_low', 'combo_uppercut', 'combo_flurry_barrage', 'twin_bazooka', 'beam_cast_ult'],
  crush: ['thunder_bagua_blitz', 'combo_spin_backfist', 'combo_uppercut', 'overhead_cleave', 'ground_slam', 'ground_slam_ult'],
  spiral: ['combo_lunge_pierce', 'spin_sweep', 'storm_spiral', 'spin_tornado', 'ground_slam', 'sky_summon_ult'],
};

export function resolveCustomSkillMotionStyleForHero(
  skill: CustomSkillSpec,
  opts: { isLuffy: boolean; isSanji: boolean; isSword: boolean }
): SkillMotionStyle {
  const hint = ((skill as { motionStyle?: string }).motionStyle ?? '').toLowerCase();
  if (hint) {
    if (hint.includes('handstand')) return 'handstand_spin';
    if (hint.includes('rocket') || hint.includes('dropkick')) return 'rocket_slingshot';
    if (hint.includes('giant_fist') || hint.includes('giant_magma_fist')) {
      return 'thumb_blow_giant';
    }
    if (hint.includes('stomp')) {
      return opts.isLuffy ? 'giant_leg_axe' : 'ground_slam';
    }
    if (
      hint.includes('twin_palm') ||
      hint.includes('double_palm') ||
      hint.includes('leo_bazooka') ||
      hint.includes('twin_pincer') ||
      hint.includes('twin_quake') ||
      hint.includes('twin_fist') ||
      hint.includes('palm_shock') ||
      hint.includes('palm_blast') ||
      hint.includes('clone_pincer') ||
      hint.includes('wing_clutch')
    ) {
      return 'twin_bazooka';
    }
    if (
      hint.includes('rapid_stamp') ||
      (hint.includes('flurry') && opts.isSanji)
    ) {
      return 'flurry_kick';
    }
    if (
      (hint.includes('gatling') || hint.includes('kong_organ') || hint.includes('sky_barrage')) &&
      opts.isLuffy
    ) {
      return 'gatling_storm';
    }
    if (hint.includes('volley') || hint.includes('arrow_volley')) {
      return 'beam_cast';
    }
    if (
      hint.includes('gatling') ||
      hint.includes('barrage') ||
      hint.includes('flurry') ||
      hint.includes('rapid_jab')
    ) {
      return 'combo_flurry_barrage';
    }
    if (
      hint.includes('iaijutsu') ||
      hint.includes('sheathe') ||
      hint.includes('saber_arc') ||
      hint.includes('cutlass_cleave') ||
      hint.includes('omnislash')
    ) {
      return 'sword_iaido';
    }
    if (hint.includes('soru') || hint.includes('blink') || hint.includes('warp')) {
      return 'soru_blink';
    }
    if (
      hint.includes('blitz') ||
      hint.includes('slash_dash') ||
      hint.includes('death_destroyer') ||
      hint.includes('dragon_lunge') ||
      hint.includes('zigzag')
    ) {
      return 'thunder_bagua_blitz';
    }
    if (
      hint.includes('skywalk') ||
      hint.includes('dive') ||
      hint.includes('aerial_galaxy') ||
      hint.includes('aerial_kanabo') ||
      hint.includes('aerial_giant') ||
      hint.includes('sky_hammer') ||
      hint.includes('cataclysm') ||
      hint.includes('emerald_sky_split')
    ) {
      return 'sky_meteor_drop';
    }
    if (
      hint.includes('fissure') ||
      hint.includes('ground_drive') ||
      hint.includes('haki_smash') ||
      hint.includes('dome_burst')
    ) {
      return 'combo_apex_smash';
    }
    if (
      hint.includes('thrust') ||
      hint.includes('pierce') ||
      hint.includes('javelin')
    ) {
      return 'combo_lunge_pierce';
    }
    if (hint.includes('vertical_fist')) {
      return 'combo_uppercut';
    }
    if (
      hint.includes('vertical_split') ||
      hint.includes('rising_kick') ||
      hint.includes('side_kick') ||
      hint.includes('spin_kick') ||
      hint.includes('roundhouse') ||
      hint.includes('acrobatic') ||
      hint.includes('bluebird')
    ) {
      return 'vertical_split_kick';
    }
    if (hint.includes('sweep')) {
      return opts.isSanji && hint.includes('kick')
        ? 'vertical_split_kick'
        : 'combo_sweep_low';
    }
    if (hint.includes('spin_punch')) {
      return 'combo_spin_backfist';
    }
    if (
      hint.includes('whip') ||
      hint.includes('tornado') ||
      hint.includes('spin') ||
      hint.includes('twirl') ||
      hint.includes('coil') ||
      hint.includes('wing_burst')
    ) {
      return 'spin_tornado';
    }
    if (hint.includes('spear_wave') || hint.includes('sword') || hint.includes('bisento')) {
      return 'sword_slash';
    }
    if (hint.includes('roar') || hint.includes('thermal_beam')) {
      return 'roar_mouth_beam';
    }
    if (
      hint.includes('beam') ||
      hint.includes('cannon') ||
      hint.includes('snipe') ||
      hint.includes('culverin') ||
      hint.includes('water_drill') ||
      hint.includes('thunder_call') ||
      hint.includes('projectile') ||
      hint.includes('blizzard') ||
      hint.includes('impact_wolf')
    ) {
      return 'beam_cast';
    }
    if (hint.includes('fire_hook')) {
      return 'combo_hook_left';
    }
    if (hint.includes('ricochet') || hint.includes('hook')) {
      return 'corkscrew_rifle';
    }
  }

  switch (skill.vfxArchetype) {
    case 'black_mamba_triangle':
      return opts.isLuffy ? 'gatling_storm' : 'combo_flurry_barrage';
    case 'king_cobra_coil':
      return 'corkscrew_rifle';
    case 'red_hawk_meteor':
      return 'combo_lunge_pierce';
    case 'gear5_dawn_star':
      return 'combo_spin_backfist';
    case 'dragon_slash_vortex':
      return opts.isSword ? 'sword_slash' : 'spin_tornado';
    case 'ifrit_hell_spiral':
      return 'flurry_kick';
    case 'phoenix_blue_nova':
      return 'spin_tornado';
    case 'galaxy_impact_dome':
      return 'combo_apex_smash';
    case 'meteor_volcano':
      return 'ground_slam';
    case 'ragnir_thunder_fall':
      return 'sky_meteor_drop';
    case 'rokushiki_shigan_blitz':
      return 'soru_blink';
    case 'haoshoku_sky_split':
      return opts.isSword ? 'sword_iaido' : 'thunder_bagua_blitz';
    case 'quake_sea_shatter':
      return 'twin_bazooka';
    case 'rankyaku_tempest':
      return 'vertical_split_kick';
    case 'kizaru_laser_rain':
      return 'beam_cast';
    case 'glacial_ice_age':
      return 'ground_slam';
    case 'ope_gamma_room':
      return 'sword_iaido';
    case 'birdcage_thread_storm':
      return 'combo_flurry_barrage';
    default:
      return opts.isSword ? 'sword_slash' : 'overhead_cleave';
  }
}

/** The place between the jaws of the imported dragons, in the space of the bone that carries the lower one (measured on the models). */
const JAWS: Record<string, readonly [number, number, number]> = { jaw_044: [0, -0.485, 2.274], Jaw: [-0.129, 0.322, -0.276] };

export class Fighter {
  public readonly slot: 1 | 2;
  public readonly spec: CharacterSpec;
  public readonly rig: FighterRig;
  public isRemoteControlled = false;
  private lastStatusTextAt = new Map<string, number>();

  public position = new THREE.Vector3();
  public velocity = new THREE.Vector3();
  public facingYaw = 0;
  /**
   * 3v3 MOBA only (set by the engine; null in every other mode). Returns the point an action with
   * the given reach should aim at, so attacks follow the movement direction instead of the opponent.
   * A reach of 0 means pure direction (no aim assist).
   */
  public aimDirector: ((reach: number, preferEnemy?: boolean | 'any', ground?: boolean, strike?: boolean) => THREE.Vector3) | null = null;
  /** Aim point, origin and yaw of the last action cast while `aimDirector` is set. */
  public readonly castAimPos = new THREE.Vector3();
  public readonly castAimOrigin = new THREE.Vector3();
  public castAimYaw = 0;

  public hp: number;
  public trailHp: number;
  public maxHp: number;
  public stamina: number;
  public maxStamina: number;
  public haki = 35;
  public readonly maxHaki = 100;

  // 3-Bar Rage Gauge (0..300), Fast Skill Energy (0..100) & Conditional Crisis Unlocks
  public rage = 100;
  public readonly maxRage = MAX_RAGE;
  public skillEnergy = 100;
  public readonly maxSkillEnergy = 100;
  public equippedSkinId = 'skin_default';
  public maxUnlockedFormTier = 99;
  /** 3v3 only: server-granted form tier. Non-null = free switching up to it (no Haki cost / drain). */
  public mobaUnlockedTier: number | null = null;
  /** Set on every 3v3 hero (local and remote); enables the 3v3-only form auras. */
  public isMobaHero = false;
  /** Active Q/E kit movement (dash, wall hop, untargetable dash, backstep, blink). */
  private kitMove: { dx: number; dz: number; speed: number; t: number; T: number; kind: KitMoveKind; /** height the move takes over from */ fromY?: number;
    /** where the hero looks meanwhile, if not ahead */ face?: number; /** places still to go to, each in the same time */ legs?: FollowPoint[] } | null = null;
  /** Seconds left of an untargetable dash; the engine reports it to the server as `phase_<slot>`. */
  public kitPhaseSec = 0;
  public get kitMoveKind(): KitMoveKind | null {
    return this.kitMove?.kind ?? null;
  }
  /** Follow-up armed by a Q/E skill (client prediction of the server window). */
  public follow: { band: FollowBand; spec: FollowUpSpec; charges: number; untilMs: number } | null = null;
  public followUsedAtMs = 0;
  public get followReady(): FollowUpSpec | null {
    const f = this.follow;
    if (!f || f.charges <= 0 || performance.now() > f.untilMs) return null;
    return f.spec;
  }
  /** The chains Q and E are in the middle of; client prediction of the server's pockets. */
  private recasts: Partial<Record<'Q' | 'E', OpenChain>> = {};
  private recastArmAtMs = { Q: 0, E: 0 };
  /** Where the mouse points on the ground, when the player aims with one. */
  public pointerAim: (() => { x: number; z: number } | null) | null = null;
  public openChain(band: 'Q' | 'E'): OpenChain | null {
    const c = this.recasts[band];
    return c && c.charges > 0 && performance.now() <= c.untilMs && c.first === followUpFor(this.spec.id, band) ? c : null;
  }
  /** The step another press of this key would play. */
  public recastReady(band: 'Q' | 'E'): FollowUpSpec | null {
    const c = this.openChain(band);
    return (c && chainStep(c.first, c.step)) ?? null;
  }
  /** For the HUD: charges and seconds left per key, or the seconds until the next cast opens the chain again. */
  private recastStatus(): FighterHudState['recasts'] {
    let out: NonNullable<FighterHudState['recasts']> | null = null;
    const now = performance.now(), sec = (ms: number) => Math.max(0, Math.round(ms / 100) / 10);
    for (const band of ['Q', 'E'] as const) {
      const c = this.openChain(band);
      if (!c && now >= this.recastArmAtMs[band]) continue;
      (out ??= {})[band] = { step: c?.step ?? 0, charges: c ? c.charges : 0, sec: c ? sec(c.untilMs - now) : 0, of: c ? c.first.windowSec : 0, wait: sec(this.recastArmAtMs[band] - now) };
    }
    return out;
  }
  /** A hit on a hero or monster gives one charge back, once per cast. */
  public refundRecast(band: FollowBand, spec: FollowUpSpec, targetKind: string): void {
    const c = band === 'R' ? undefined : this.recasts[band];
    if (!c || !recastRefunds(spec, targetKind, c.refreshed)) return;
    c.refreshed = true;
    c.charges += 1;
  }
  /** After a hero kill the server hands the dashes back; so does the client. */
  public rechargeRecast(): void {
    const spec = followUpFor(this.spec.id, 'Q');
    if (!spec?.recast || !spec.refresh || this.hp <= 0) return;
    this.openRecast('Q', spec);
    this.vfx.spawnShockwave(this.position, spec.color, 0.4, 3.4, 0.36);
  }
  private openRecast(band: 'Q' | 'E', first: FollowUpSpec, seed?: FollowPoint | null): void {
    const home = { x: this.position.x, z: this.position.z };
    let anchor: FollowPoint | null = first.plant === 'double' ? home : null;
    if (first.plant === 'seed') {
      const at = seed ?? { x: home.x + Math.sin(this.facingYaw) * 5, z: home.z + Math.cos(this.facingYaw) * 5 };
      const d = Math.hypot(at.x - home.x, at.z - home.z), k = d > SEED_REACH ? SEED_REACH / d : 1;
      anchor = { x: home.x + (at.x - home.x) * k, z: home.z + (at.z - home.z) * k };
    }
    this.recasts[band] = { first, step: 0, charges: first.charges, untilMs: performance.now() + first.windowSec * 1000, refreshed: false, home, anchor,
      path: chainSteps(first).some((x) => x.kind === 'echo') ? [home] : null, shown: false };
  }
  /** The way covered since a chain began, for strikes that fall on all of it at once. */
  private trackChains(): void {
    for (const c of [this.recasts.Q, this.recasts.E]) {
      if (!c?.path || c.path.length > 48 || performance.now() > c.untilMs) continue;
      const last = c.path[c.path.length - 1];
      if (Math.hypot(this.position.x - last.x, this.position.z - last.z) >= 0.7) c.path.push({ x: this.position.x, z: this.position.z });
    }
  }
  /** `slot` is the exact skill slot (combo matters), or a bare band when the server armed it. True when armed. */
  public armFollowUp(slot: string | undefined, trigger: FollowTrigger, charges?: number, ms?: number): boolean {
    if (!this.isMobaHero || this.isRemoteControlled || !slot) return false;
    const bare = slot === 'Q' || slot === 'E' || slot === 'R';
    const band: FollowBand | null = bare ? slot : followBandOfSkill(slot);
    const spec = bare ? followUpFor(this.spec.id, band) : followUpForSlot(this.spec.id, slot);
    if (!spec || !band || spec.on !== trigger) return false;
    if (spec.recast && band !== 'R') {
      const now = performance.now();
      if (now < this.recastArmAtMs[band]) return false;
      this.recastArmAtMs[band] = now + (spec.rearmMs ?? FOLLOW_REARM_MS);
      this.openRecast(band, spec, spec.plant === 'seed' ? this.pointerAim?.() ?? this.castAimPos : null);
      return true;
    }
    this.follow = { band, spec, charges: charges ?? spec.charges, untilMs: performance.now() + (ms ?? spec.windowSec * 1000) };
    this.vfx.moves.armed({ id: this.spec.id, form: this.formIndex, snake: this.subMode === 'snakeman', tint: this.outfitTint, at: this.feet, yaw: this.facingYaw, floor: this.vfx.floorAt });
    return true;
  }
  public riftSpeed = RIFT_WALK_SPEED;
  public riftHaste = 0;
  public riftAttackSpeed = 0;
  public skill1Variant = { rangeMult: 1, damageMult: 1, cooldownMult: 1 };
  public skill2Variant = { rangeMult: 1, damageMult: 1, cooldownMult: 1 };
  private equippedRuneLevels: Record<string, number> = {};
  private unlockedRuneRings = 3;
  private equippedScrollIds: Partial<Record<ScrollSlot, string>> = {};
  public equippedCustomSkills: CustomSkillBinding[] = [];
  private equippedFormSkills: Record<string, CustomSkillBinding[]> = {};
  public customSkillCooldowns: Record<string, number> = {};
  public equippedComboTechs: string[] = [];
  private recentGuardDashTimer = 0;
  private dashGuardJChainTimer = 0;
  private jkiFeintWindowTimer = 0;
  private jjloLauncherWindowTimer = 0;
  private uiSkillChainWindowTimer = 0;
  public equippedRuneIds: (string | null)[] = normalizeRuneSlots([
    'rune_red_starter',
    null,
    'rune_purple_starter',
    null,
    'rune_green_starter',
    null,
  ]);
  public runeTotals: ComputedRuneTotals = computeEquippedRuneTotals(
    this.equippedRuneIds,
    this.equippedRuneLevels,
    this.unlockedRuneRings
  );
  public isAwakened = false;
  public desperationReady = false;
  public desperationUsed = false;
  public shipModifiers = {
    hpMult: 1,
    atkMult: 1,
    defMult: 1,
    speedMult: 1,
    startingRageBonus: 0,
    ultDmgMult: 1,
  };
  private transformedTiersUsedThisRound = new Set<number>([0]);

  public formIndex = 0;
  public subMode: Gear4SubMode = 'boundman';
  public state: FighterState = 'idle';
  public stateTimer = 0;
  private lastOpponentDist = 8.0;
  private lockedStateElapsedSec = 0;

  public invulnTimer = 0;
  public dropGroundHeight?: (x:number,z:number)=>number;
  private dropView?:DropView;
  private slamClub?:THREE.Group;
  private phantomCuts?:PhantomCuts;
  private readonly stunCrown = new StunCrown();
  private stunRemaining=0;
  private readonly reaction=new BodyReaction();
  private readonly toss=new AirToss();
  /** The part of the hero that turns over in the air, and how it stood before that (put back before the next pose). */
  private tossBody: THREE.Object3D | null=null;
  private readonly tossPos=new THREE.Vector3();
  private readonly tossQuat=new THREE.Quaternion();
  private lastSignature=0;
  private readonly passiveRing = new PassiveRing();
  private passive = createPassive();
  private passiveMs=0;
  /** Seconds left of the gesture of a press without a strike (Shambles, raising the guard). */
  private gesture=0;
  /** Local modes run the further presses of the R themselves; a server sends `serverStep` (undefined = local). */
  public step?:StepState;
  public serverStep?:StepView|null;
  /** The aimed cast that began the latest R. */
  public lastUltimate?:UltimateCast;
  public get stepStatus():StepView|null{
    return this.serverStep===undefined?stepView(this.step,this.passiveMs):this.serverStep;
  }
  public get holding():boolean{return this.activeAttack?.targeted?.heldMs!==undefined;}
  /** The clock of `step`, milliseconds. */
  public get stepClock():number{return this.passiveMs;}
  /** Local modes: the stance of a further press stands until then. */
  public raiseStance(untilMs:number){
    this.passive.parryUntil=untilMs;
    this.passive.parriedBy=null;
  }
  /** Somebody has just struck the stance. */
  public get answering():boolean{return !!this.passive.parriedBy;}
  public takeAnswer():boolean{
    const hit=this.answering;
    this.passive.parriedBy=null;
    return hit;
  }
  /** A chain, a double or Shambles puts the hero somewhere else at once. */
  public standAt(x:number,z:number){
    this.position.set(x,0,z);
    this.velocity.set(0,0,0);
    if(!this.isMobaHero)this.rig.root.position.copy(this.position);
  }
  /** Held up by a throw (duels): called every frame while it lasts. */
  public hang(dt:number){
    this.activeAttack=null;
    this.state='hitstun';
    this.stateTimer=Math.max(this.stateTimer,.12);
    this.velocity.set(0,0,0);
    this.position.y+=(1.7-this.position.y)*Math.min(1,dt*9);
  }
  public playGesture(){
    this.gesture=.42;
    this.customUniversal?.playClip('skill',{durationSec:.42,motionStyle:'combo_uppercut',strikeSide:1,retrigger:true});
  }
  // Undefined means a local simulation. Null is an authoritative empty meter.
  public serverPassive:PassiveView|null|undefined;
  public get passiveStatus(){
    return this.serverPassive===undefined?passiveView(this.spec.id,this.passive,this.passiveMs):this.serverPassive;
  }
  public get untargetable(){
    return this.serverPassive===undefined?phased(this.spec.id,this.passive,this.passiveMs):!!this.serverPassive?.phased;
  }
  public styleBonus(enemy:Fighter){
    return this.serverPassive===undefined && !this.isMobaHero ? signatureBonus(this.passive.signature,this.passiveMs,enemy):0;
  }
  public styleHit(enemy:Fighter,before:number,slot?:string,cast?:UltimateCast,pulse=0){
    if(this.serverPassive!==undefined || this.isMobaHero)return;
    const victim={x:enemy.position.x,z:enemy.position.z,hp:enemy.hp,maxHp:enemy.maxHp};
    const result=signatureHit(this.spec.id,this.passive.signature,this.passiveMs,this,victim,before,slot,cast,pulse);
    if(result.heal)this.hp=Math.min(this.maxHp,this.hp+result.heal);
    if(result.refund)this.cooldowns.O_ult=Math.max(0,this.cooldowns.O_ult-result.refund);
    addSignatureStacks(this.spec.id,this.passive,result.stacks,this.passiveMs);
  }
  public recordHeroHit(ultimate:boolean,killed:boolean,lost:number,slot?:string,distanceM?:number){
    if(this.serverPassive!==undefined || this.isMobaHero)return;
    if(ultimate)rewardPassive(this.spec.id,this.passive,this.passiveMs,killed);
    else chargePassive(this.spec.id,this.passive,this.passiveMs,{kind:'hero_hit',slot,distanceM});
  }
  public incomingDamage(damage:number,fromHero=false){
    if(this.serverPassive!==undefined || this.isMobaHero){
      const sig=this.serverPassive?.signature;
      if(this.serverPassive?.parry || this.serverPassive?.phased || sig?.buff==='guard'||sig?.buff==='revenge')return 0;
      if(sig?.buff==='shield')damage=Math.max(0,damage-sig.value);
      if(sig?.buff==='armor' && damage>0)damage=Math.max(1,Math.round(damage*.7));
      if(sig?.buff==='last')damage=Math.min(damage,Math.max(0,this.hp-1));
      // Visual prediction only. Network damage events already include mitigation.
      if(!damage || !this.serverPassive?.active)return damage;
      const mode=passives[this.spec.id][0];
      if(mode==='last')return Math.min(damage,Math.max(0,this.hp-1));
      if(mode==='armor')return Math.round(damage*.55);
      return 0;
    }
    if(fromHero && damage>0 && !this.untargetable){
      // The stance of a second press swallows the blow; the host sends it back.
      if(answerBlow(this.passive,this.passiveMs,'foe'))return 0;
      chargePassive(this.spec.id,this.passive,this.passiveMs,{kind:'damage_taken'});
    }
    return passiveDamage(this.spec.id,this.passive,this.passiveMs,this.hp,damage,null);
  }
  public settleDamage(){
    const payment=settlePassive(this.passive,this.passiveMs);
    if(!payment?.damage || this.hp<=0 || this.serverPassive!==undefined)return 0;
    const amount=Math.min(this.hp,payment.damage);
    this.hp-=amount;
    this.triggerHitFlash();
    return amount;
  }
  public hitFlashTimer = 0;
  public stunReactionTimer = 0;
  public stunReactionSide = 1;
  public guardStartTimeMs = 0;
  public heavyChargeTime = 0;
  public dashTimer = 0;
  public dashDir = new THREE.Vector3();
  public stealthTimer = 0;
  public burnTimer = 0;
  public burnTickAcc = 0;
  public slowTimer = 0;
  /** How much slower while `slowTimer` runs. */
  public slowPct = .28;
  public bleedTimer = 0;
  public bleedTickAcc = 0;
  public armorShredTimer = 0;
  public wetTimer = 0;
  // Flagship Active Cannon Status Timers & Modifiers
  public shipPoisonTimer = 0;
  public shipPoisonDps = 0;
  public shipPoisonTickAcc = 0;
  public shipPoisonDualBurn = false;
  public shipArmorBuffTimer = 0;
  public shipArmorBuffPct = 0;
  public shipAtkBuffTimer = 0;
  public shipAtkBuffPct = 0;
  public shipSpeedBuffTimer = 0;
  public shipSpeedBuffPct = 0;
  public shipDefShredTimer = 0;
  public shipDefShredPct = 0;
  private shipBastionAuraAcc = 0;
  public airJumpsLeft = 1;
  public walkCycle = 0;

  // Squash & Stretch spring
  public squashX = 1;
  public squashY = 1;
  private wasGrounded = true;
  private prevFootstepHalfStride = 0;
  private prevGear5WheelStep = 0;
  private landingSettleTimer = 0;
  private wasGroundedLastFrame = true;
  private gear5ShowcaseEmote: Gear5ShowcaseEmote | null = null;

  // Combo & Combat Tracking
  public comboChain: ('J' | 'L')[] = [];
  private comboStrikeParity = 0;
  private comboAnimStep = 0;
  public comboResetTimer = 0;
  public comboHitCount = 0;
  public comboDamage = 0;
  public comboHitTimer = 0;
  public lastMoveLabel = 'Ready';
  public activeAttack: ActiveAttackData | null = null;
  public cooldowns: Record<SkillSlot, number> = {
    U_neutral: 0,
    W_U: 0,
    S_U: 0,
    I_neutral: 0,
    W_I: 0,
    S_I: 0,
    O_ult: 0,
  };

  // Match Stats
  public roundsWon = 0;
  public peakFormIndex = 0;
  public totalDamageDealt = 0;
  public maxCombo = 0;
  public timeSinceDamaged = 0;
  public ultCastCounter = 0;
  public lastUltPrimaryHitCastId = 0;

  // Optional user-loaded .vrm or Universal (.vrm/.glb/.fbx) avatar override
  private customVrm: LoadedVrmAvatar | null = null;
  private customUniversal: LoadedUniversalAvatar | null = null;
  private awaitingExternalModel = false;
  private activeStealthAlpha = 1;
  private activeStealthTint: number | null = null;
  private stealthMaterialsDirty = true;
  private cachedStealthMaterials: THREE.Material[] = [];
  private readonly stealthTintScratch = new THREE.Color();

  // Runtime secondary cloth/cape/hair/wing/tail spring physics (`maath` + `simplex-noise`)
  public readonly secondaryMotion: SecondaryMotionRig;
  private readonly yawDampState: {
    yaw: number;
    __damp?: Record<string, number>;
  } = { yaw: 0 };
  private readonly motionLean: {
    pitch: number;
    roll: number;
    __damp?: Record<string, number>;
  } = { pitch: 0, roll: 0 };
  private prevLeanYaw = 0;

  // Procedural Curved CatmullRomCurve3 Elastic Limbs + 24-Fist InstancedMesh Gatling Pool (Luffy)
  public readonly elasticLimbs: ElasticLimbController | null = null;
  private readonly preTsRubberMat: THREE.Material | null = null;
  private readonly preTsGear2Mat: THREE.Material | null = null;
  private readonly preTsElasticMeshes: THREE.Mesh[] = [];

  // Canon One Piece 3D Awakened Familiars & Homies Rig (ring-free)
  public readonly familiarsRig: AwakenedFamiliarsRig;
  private readonly formAuraRig: FormAuraRig;
  private transformBurstTimer = 0;
  /** True while the transformation burst (and its camera shot) runs. */
  public get isTransformBursting(): boolean {
    return this.transformBurstTimer > 0;
  }
  private familiarElapsed = 0;
  private readonly familiarCtx: FamiliarUpdateContext = {
    formIndex: 0,
    formId: '',
    maxFormTier: 0,
    isAwakened: false,
    subMode: 'boundman',
    state: 'idle',
    formScale: 1,
  };
  private readonly formAuraCtx: FormAuraUpdateContext = {
    formIndex: 0,
    formId: '',
    isAwakened: false,
    subMode: 'boundman',
    state: 'idle',
    renderedHeight: 3.15,
    transformFlash: 0,
  };
  private readonly universalMotionOpts = {
    chainVariant: undefined as number|undefined,
    chainFinish:false,
    motionStyle: 'standard',
    inStartup: false,
    isGear2: false,
    isSword: false,
    isKicker: false,
    sanjiFlameTier: 0,
    moveSpeedRatio: 0,
    gear5Emote: null as Gear5ShowcaseEmote | null,
    inShowcase: false,
  };
  private readonly motionStyleQueryOpts = {
    isSkillOrUlt: false,
    isSword: false,
    isKicker: false,
    isUlt: false,
  };

  // Aura & Gear 2 steam particle timers
  private auraTick = 0;
  private gear2SteamTick = 0;

  public get mesh(): THREE.Group {
    return this.rig.root;
  }

  public getUniversalAvatar(): LoadedUniversalAvatar | null {
    return this.customUniversal;
  }

  private emitThrottledStatusText(
    text: string,
    color: string,
    scale: number,
    cooldownMs = 1500,
    key?: string
  ): void {
    const cacheKey = key ?? text;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastStatusTextAt.get(cacheKey);
    if (prev !== undefined && now - prev < cooldownMs) return;
    this.lastStatusTextAt.set(cacheKey, now);
    this.cb.onFloatingText(this.position, text, color, scale);
  }

  constructor(
    slot: 1 | 2,
    spec: CharacterSpec,
    assets: LoadedAssets,
    private vfx: VFXManager,
    private sound: SoundManager,
    private projectiles: ProjectileManager,
    private cb: FighterCallbacks
  ) {
    this.slot = slot;
    this.spec = spec;
    this.maxHp = spec.baseStats.hp;
    this.hp = this.maxHp;
    this.trailHp = this.maxHp;
    this.maxStamina = spec.baseStats.stamina;
    this.stamina = this.maxStamina;

    this.rig = buildCharacterRig(spec.id, assets);
    this.rig.root.add(this.passiveRing.mesh,this.stunCrown.mesh);
    if (hasManifestModel(spec.id)) {
      this.awaitingExternalModel = true;
      this.rig.bodyPivot.visible = false;
    }
    // Detach dynamic PointLight from scene graph permanently so transformations & skills NEVER recompile WebGL shaders!
    this.rig.auraLight.visible = false;
    this.rig.auraLight.intensity = 0;
    this.rig.root.remove(this.rig.auraLight);
    if ((spec.id as string) === 'bigmom_soul') {
      // Hide legacy static 2-sphere placeholder on procedural torso so AwakenedFamiliarsRig owns Napoleon/Prometheus/Hera cleanly
      for (const child of this.rig.torso.children) {
        if (child instanceof THREE.Group && child.children.length === 2) {
          child.visible = false;
        }
      }
    }
    if (this.isLuffyFighter()) {
      this.elasticLimbs = new ElasticLimbController(this.rig);
      if (this.isPreTimeskipLuffy()) {
        this.preTsRubberMat = inked(new THREE.MeshStandardMaterial({ color: 0xeeb890 }), 'skin');
        this.preTsGear2Mat = inked(new THREE.MeshStandardMaterial({ color: 0xff9aa2 }), 'flush');
        // Cache elastic limb meshes once on construction to eliminate per-frame `.traverse()`!
        this.elasticLimbs.group.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (m.isMesh) {
            this.preTsElasticMeshes.push(m);
          }
        });
      }
    }
    this.familiarsRig = new AwakenedFamiliarsRig(spec.id);
    this.rig.root.add(this.familiarsRig.root);
    this.formAuraRig = new FormAuraRig(spec.id);
    this.rig.root.add(this.formAuraRig.root);
    this.secondaryMotion = new SecondaryMotionRig(slot);
    this.rig.applyFormVisual(0, this.subMode);
    this.syncScale();
    this.syncFamiliars();
  }

  private isLuffyFighter(): boolean {
    const id = this.spec.id as string;
    return id === 'luffy' || id === 'luffy_post_ts';
  }

  private isPreTimeskipLuffy(): boolean {
    return (this.spec.id as string) === 'luffy';
  }

  public setGear5ShowcaseEmote(emote: Gear5ShowcaseEmote | null): void {
    this.gear5ShowcaseEmote = emote;
  }

  public isGear5Active(): boolean {
    return this.currentForm.id === 'luffy_gear5';
  }

  private isGear4Active(): boolean {
    return this.currentForm.id === 'luffy_gear4';
  }

  private isGear3Active(): boolean {
    const fid = this.currentForm.id;
    return fid === 'luffy_gear3' || fid === 'luffy_pre_ts_gear3';
  }

  private isGear2Active(): boolean {
    const fid = this.currentForm.id;
    return (
      fid === 'luffy_gear2' ||
      fid === 'luffy_pre_ts_gear2' ||
      fid === 'luffy_post_ts_redhawk'
    );
  }

  private getLuffyVisualFormTier(): number {
    if (this.isGear5Active()) return 4;
    if (this.isGear4Active()) return 3;
    if (this.isGear3Active()) return 2;
    if (this.isGear2Active()) return 1;
    return 0;
  }

  public getFormSyncProfile(): FormSyncProfile {
    return getFormSyncProfile(
      this.spec.id,
      this.formIndex,
      this.currentForm.id,
      this.subMode
    );
  }

  private readonly handleSnakemanAirPopBend = (
    localPos: THREE.Vector3,
    dir: THREE.Vector3
  ): void => {
    _tmpAirPopPos.copy(localPos);
    this.rig.root.localToWorld(_tmpAirPopPos);
    this.rig.root.getWorldQuaternion(_tmpAirPopQuat);
    _tmpAirPopDir.copy(dir).applyQuaternion(_tmpAirPopQuat).normalize();
    this.vfx.moves.corner(this.snakemanSpot(_tmpAirPopPos), _tmpAirPopDir, this.activeAttack?.isUltimate ? 1.7 : 1);
  };
  /** One fist of the Snakeman's barrage comes down there. */
  private readonly handleSnakemanFist = (localPos: THREE.Vector3, dir: THREE.Vector3, size: number): void => {
    const group = this.elasticLimbs?.gatlingPool.group ?? this.rig.root;
    group.localToWorld(_tmpAirPopPos.copy(localPos));
    _tmpAirPopDir.copy(dir).applyQuaternion(group.getWorldQuaternion(_tmpAirPopQuat)).normalize();
    this.vfx.moves.struck(this.snakemanSpot(_tmpAirPopPos), _tmpAirPopDir, size / 1.9);
  };
  private snakemanSpot(at: THREE.Vector3) {
    return { id: this.spec.id, form: this.formIndex, snake: true, tint: this.outfitTint, at, yaw: this.facingYaw, floor: this.vfx.floorAt };
  }

  /**
   * Ensures Pre-Timeskip Luffy (`this.id === 'luffy'`) NEVER tints his stretched arms/hands/feet
   * with dark Busoshoku Haki (`0x16051a`) or crimson Haki rings (`0xf43f5e`), keeping natural rubber
   * or rosy Gear 2 steam skin (`luffy_post_ts` retains full Busoshoku Haki).
   */
  private sanitizePreTsLuffyElasticMaterials(): void {
    if (!this.isPreTimeskipLuffy() || !this.elasticLimbs) return;
    const cleanSkinMat = this.isGear2Active() ? this.preTsGear2Mat : this.preTsRubberMat;
    if (!cleanSkinMat) return;
    const meshes = this.preTsElasticMeshes;
    for (let i = 0; i < meshes.length; i++) {
      const mesh = meshes[i];
      if (!mesh.material) continue;
      const mat = mesh.material as THREE.MeshStandardMaterial & THREE.MeshBasicMaterial;
      if (mat.color instanceof THREE.Color) {
        const hex = mat.color.getHex();
        if (hex === 0x16051a) {
          mesh.material = cleanSkinMat;
        } else if (hex === 0xf43f5e && mat.blending === THREE.AdditiveBlending) {
          mesh.visible = false;
        }
      }
    }
  }

  private triggerLuffyElasticStretch(opts: ElasticStretchOptions, rawTier: number): void {
    if (!this.elasticLimbs) return;
    const profile = this.getFormSyncProfile();
    const luffyMode = opts.formMode ?? profile.luffyFormMode ?? 'base';
    const renderedHeight = opts.renderedHeight ?? this.getRenderedWorldHeight();
    if (this.isPreTimeskipLuffy()) {
      const preTsTier = luffyMode === 'gear2' ? 1 : 0;
      const isG2 = luffyMode === 'gear2';
      this.elasticLimbs.triggerStretch(
        {
          ...opts,
          formMode: luffyMode,
          renderedHeight,
          hakiCoated: false,
          flaming: isG2,
          flameHex: isG2 ? 0xffb3c1 : 0xf8fafc,
          boundmanCompress: false,
          snakemanBends: 0,
          kingCobraCoil: false,
        },
        preTsTier
      );
      this.sanitizePreTsLuffyElasticMaterials();
      return;
    }

    const isG2 = luffyMode === 'gear2';
    const isBoundman = luffyMode === 'boundman';
    const isSnakeman = luffyMode === 'snakeman';
    const isGear5 = luffyMode === 'gear5';
    const resolvedBends = isSnakeman ? (opts.snakemanBends ?? 0) : 0;
    const resolvedKingCobra = isSnakeman && Boolean(opts.kingCobraCoil);
    const resolvedOnAirPop =
      isSnakeman && (resolvedBends > 0 || resolvedKingCobra)
        ? (opts.onAirPopBend ?? this.handleSnakemanAirPopBend)
        : opts.onAirPopBend;

    this.elasticLimbs.triggerStretch(
      {
        ...opts,
        formMode: isBoundman ? 'boundman' : luffyMode,
        renderedHeight,
        giantScale: isBoundman ? Math.max(2.85, opts.giantScale ?? 2.85) : opts.giantScale,
        hakiCoated: isBoundman || isSnakeman ? true : Boolean(opts.hakiCoated),
        flaming:
          isBoundman || isSnakeman || isGear5
            ? false
            : isG2
              ? (opts.flaming ?? true)
              : Boolean(opts.flaming),
        flameHex: isG2
          ? (opts.flameHex ?? 0xff6b8b)
          : isGear5
            ? 0xfef08a
            : isBoundman
              ? 0xdc2626
              : isSnakeman
                ? 0xff002b
                : (opts.flameHex ?? profile.trailPrimaryHex),
        boundmanCompress: isBoundman ? true : false,
        snakemanBends: resolvedBends,
        kingCobraCoil: resolvedKingCobra,
        onAirPopBend: resolvedOnAirPop,
      },
      rawTier
    );
  }

  private rainPoint(aim: THREE.Vector3): THREE.Vector3 {
    const center = aim.clone().sub(this.position).setY(0).clampLength(0, SKY_RAIN.range).add(this.position);
    center.y = this.vfx.floorAt?.(center.x, center.z) ?? 0;
    return center;
  }

  private startRain(center: THREE.Vector3): void {
    this.startLuffyGatlingStorm({
      durationSec: SKY_RAIN.startup + SKY_RAIN.duration, reach: SKY_RAIN.range,
      formTier: 3, isAwakened: false, formMode: 'snakeman', pattern: 'sky_rain',
      targetDistance: center.distanceTo(this.position), fistScaleMultiplier: 1.28,
      hakiCoated: true, onLand: this.handleSnakemanFist,
    });
    this.sound.playRubberSnap();
  }

  private startLuffyGatlingStorm(opts: {
    durationSec: number;
    reach: number;
    formTier: number;
    isAwakened: boolean;
    fistScaleMultiplier?: number;
    aimedStorm?: boolean;
    pattern?: 'forward' | 'sky_rain' | 'mamba_zigzag' | 'storm_spiral';
    targetDistance?: number;
    hakiCoated?: boolean;
    formMode?: LuffyFormMode;
    heads?: number;
    fan?: number;
    far?: number;
    onLand?: (at: THREE.Vector3, way: THREE.Vector3, size: number) => void;
  }): void {
    if (!this.elasticLimbs) return;
    type StormStartOpts = Parameters<typeof this.elasticLimbs.gatlingPool.startStorm>[0];
    const profile = this.getFormSyncProfile();
    const luffyMode = opts.formMode ?? profile.luffyFormMode ?? 'base';
    if (this.isPreTimeskipLuffy()) {
      const isG2 = luffyMode === 'gear2';
      const isG3 = luffyMode === 'gear3';
      const preTsTier = isG2 ? 1 : 0;
      const payload = {
        ...opts,
        formMode: luffyMode,
        formTier: preTsTier,
        isAwakened: isG2,
        fistScaleMultiplier: opts.fistScaleMultiplier ?? (isG3 ? 3.2 : 1.0),
        pattern: opts.pattern ?? 'forward',
        hakiCoated: false,
      } as StormStartOpts;
      this.elasticLimbs.gatlingPool.startStorm(payload);
      return;
    }
    const isSnakeman = luffyMode === 'snakeman';
    const isBoundman = luffyMode === 'boundman';
    const isGear5 = luffyMode === 'gear5';
    const isG2 = luffyMode === 'gear2';
    const resolvedHaki =
      isSnakeman || isBoundman
        ? true
        : isGear5
          ? false
          : (opts.hakiCoated ?? luffyMode === 'gear3');
    const payload = {
      ...opts,
      formMode: luffyMode,
      formTier: isSnakeman || isBoundman ? 3 : isGear5 ? 4 : opts.formTier,
      isAwakened: isBoundman ? false : isG2,
      fistScaleMultiplier: isBoundman
        ? Math.max(2.6, opts.fistScaleMultiplier ?? 2.6)
        : opts.fistScaleMultiplier,
      pattern: isSnakeman ? (opts.pattern ?? 'mamba_zigzag') : opts.pattern,
      hakiCoated: resolvedHaki,
    } as StormStartOpts;
    this.elasticLimbs.gatlingPool.startStorm(payload);
  }

  private computePhaseLockedAttackProgress(atk: ActiveAttackData | null): number {
    if (!atk) return 0;
    const s = Math.max(0.03, atk.startupSec);
    const a = Math.max(0.04, atk.activeSec);
    const r = Math.max(0.05, atk.recoverySec);
    const t = atk.elapsed;
    if(atk.targeted && !atk.isGatlingStorm){
      const spec=atk.targeted.cast.spec;
      if(atk.targeted.heldMs!==undefined)return .2+.012*Math.sin(atk.targeted.heldMs*.045)*Math.min(1,atk.targeted.heldMs/900);
      const contact=spec.windup;
      const end=contact+channelDuration(spec);
      if(t<=contact){
        const progress=t/contact;
        return .22*progress+.28*THREE.MathUtils.smoothstep(progress,.62,1);
      }
      if(t<end && spec.channel) return .5+.075*Math.sin(2*Math.PI*(t-contact)/spec.channel.interval);
      return .5+.5*THREE.MathUtils.smoothstep(t-end,0,Math.max(.1,s+a+r-end));
    }
    if(atk.mouseRoute){
      const lead=Math.min(.065,atk.hitInterval*.5);
      const last=(atk.totalHits??1)-1;
      const beat=Math.max(0,Math.min(last,Math.floor((t-s+lead)/atk.hitInterval)));
      const contact=s+beat*atk.hitInterval;
      const start=beat===0?0:contact-lead;
      const end=beat===last?s+a+r:contact+atk.hitInterval-lead;
      if(t<=contact)return .36*Math.max(0,(t-start)/(contact-start));
      return .36+.64*Math.min(1,(t-contact)/(end-contact));
    }
    if (t <= s) {
      return 0.28 * THREE.MathUtils.clamp(t / s, 0, 1);
    }
    if (t <= s + a) {
      return 0.28 + 0.28 * THREE.MathUtils.clamp((t - s) / a, 0, 1);
    }
    return 0.56 + 0.44 * THREE.MathUtils.clamp((t - s - a) / r, 0, 1);
  }

  private isKaidoDragonActive(): boolean {
    return (
      (this.spec.id as string) === 'kaido' &&
      (this.currentForm.id === 'kaido_dragon' || this.formIndex === 1)
    );
  }

  private isKaidoHybridActive(): boolean {
    return (
      (this.spec.id as string) === 'kaido' &&
      (this.currentForm.id === 'kaido_hybrid' || this.formIndex === 2)
    );
  }

  private isKaidoFlameDragonActive(): boolean {
    return (
      (this.spec.id as string) === 'kaido' &&
      (this.currentForm.id === 'kaido_flamedragon' || this.formIndex === 3)
    );
  }

  private isSanjiFighter(): boolean {
    const id = this.spec.id as string;
    return id === 'sanji' || id === 'sanji_pre_ts';
  }

  private isSwordFighter(): boolean {
    const id = this.spec.id as string;
    return (
      id === 'zoro' ||
      id === 'zoro_pre_ts' ||
      id === 'shanks_crimson' ||
      id === 'roger_king' ||
      id === 'law_surgeon' ||
      id === 'brook_soul' ||
      id === 'brook_pre_ts' ||
      id === 'rayleigh_dark' ||
      id === 'fujitora_gravity'
    );
  }

  public hasExternalAvatar(): boolean {
    return Boolean(this.customUniversal || this.customVrm);
  }

  public setAwaitingExternalModel(awaiting: boolean): void {
    this.awaitingExternalModel = awaiting;
    if (!this.customUniversal && !this.customVrm) {
      this.rig.bodyPivot.visible = !awaiting;
    }
  }

  public attachCustomVrm(avatar: LoadedVrmAvatar | null): void {
    if (this.customVrm) {
      this.releaseStealthMaterialOwnership();
      this.customVrm.container.rotation.z = 0;
      this.rig.root.remove(this.customVrm.container);
    }
    if (!this.customUniversal) {
      this.secondaryMotion.clear();
    }
    this.customVrm = avatar;
    if (avatar) {
      this.awaitingExternalModel = false;
      this.rig.bodyPivot.visible = false;
      avatar.container.rotation.z = 0;
      this.rig.root.add(avatar.container);
      const hasNativeVrmSpringBones =
        (avatar.vrm.springBoneManager?.joints?.size ?? 0) > 0;
      if (!this.customUniversal && !hasNativeVrmSpringBones) {
        this.secondaryMotion.attachToRoot(avatar.container);
      }
    } else if (!this.customUniversal && !this.awaitingExternalModel && !hasManifestModel(this.spec.id)) {
      this.rig.bodyPivot.visible = true;
    } else if (!this.customUniversal && hasManifestModel(this.spec.id)) {
      this.awaitingExternalModel = true;
      this.rig.bodyPivot.visible = false;
    }
    this.stealthMaterialsDirty = true;
    this.applyStealthToExternalAvatars();
    this.syncScale();
  }

  public attachUniversalAvatar(avatar: LoadedUniversalAvatar | null): void {
    if (this.customUniversal) {
      this.releaseStealthMaterialOwnership();
      this.customUniversal.container.rotation.x = 0;
      this.customUniversal.container.rotation.z = 0;
      this.rig.root.remove(this.customUniversal.container);
    }
    this.secondaryMotion.clear();
    this.customUniversal = avatar;
    if (avatar) {
      this.awaitingExternalModel = false;
      this.rig.bodyPivot.visible = false;
      avatar.container.rotation.x = 0;
      avatar.container.rotation.z = 0;
      this.rig.root.add(avatar.container);
      const hasNativeVrmSpringBones =
        (avatar.vrm?.springBoneManager?.joints?.size ?? 0) > 0;
      if (!hasNativeVrmSpringBones) {
        this.secondaryMotion.attachToRoot(avatar.container);
      }
    } else if (this.customVrm) {
      const hasNativeVrmSpringBones =
        (this.customVrm.vrm.springBoneManager?.joints?.size ?? 0) > 0;
      if (!hasNativeVrmSpringBones) {
        this.secondaryMotion.attachToRoot(this.customVrm.container);
      }
    } else if (!this.awaitingExternalModel && !hasManifestModel(this.spec.id)) {
      this.rig.bodyPivot.visible = true;
    } else if (hasManifestModel(this.spec.id)) {
      this.awaitingExternalModel = true;
      this.rig.bodyPivot.visible = false;
    }
    this.stealthMaterialsDirty = true;
    this.applyStealthToExternalAvatars();
    this.syncScale();
  }

  public setStealthOpacity(alpha: number, tintHex?: number): void {
    const nextAlpha = THREE.MathUtils.clamp(alpha, 0.08, 1.0);
    const nextTint = nextAlpha < 0.995 && tintHex !== undefined ? tintHex : null;
    if (
      !this.stealthMaterialsDirty &&
      Math.abs(nextAlpha - this.activeStealthAlpha) < 0.01 &&
      nextTint === this.activeStealthTint
    ) {
      return;
    }
    this.activeStealthAlpha = nextAlpha;
    this.activeStealthTint = nextTint;
    this.rig.setStealthOpacity(nextAlpha);
    this.applyStealthToExternalAvatars();
  }

  private releaseStealthMaterialOwnership(): void {
    if (this.activeStealthAlpha < 0.995 || this.activeStealthTint !== null) {
      const prevAlpha = this.activeStealthAlpha;
      const prevTint = this.activeStealthTint;
      this.activeStealthAlpha = 1.0;
      this.activeStealthTint = null;
      this.stealthMaterialsDirty = false;
      this.applyStealthToExternalAvatars();
      this.activeStealthAlpha = prevAlpha;
      this.activeStealthTint = prevTint;
    }
    for (let i = 0; i < this.cachedStealthMaterials.length; i++) {
      const mat = this.cachedStealthMaterials[i];
      if (STEALTH_MATERIAL_OWNER.get(mat) === this) {
        STEALTH_MATERIAL_OWNER.delete(mat);
      }
      if (mat.userData && '__stealthOwner' in mat.userData) {
        delete mat.userData.__stealthOwner;
      }
    }
    this.cachedStealthMaterials.length = 0;
    this.stealthMaterialsDirty = true;
  }

  private applyStealthToExternalAvatars(): void {
    if (this.stealthMaterialsDirty) {
      const seen = new Set<THREE.Material>();
      const collected: THREE.Material[] = [];
      const roots: THREE.Object3D[] = [];
      if (this.customUniversal?.container) roots.push(this.customUniversal.container);
      if (this.customVrm?.container) roots.push(this.customVrm.container);

      for (let r = 0; r < roots.length; r++) {
        roots[r].traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh || !mesh.material) return;
          if (Array.isArray(mesh.material)) {
            let mutated = false;
            const nextArr = mesh.material.map((mat) => {
              if (!mat || mat.userData.__skipStealth) return mat;
              if ('__stealthOwner' in mat.userData) {
                delete mat.userData.__stealthOwner;
              }
              let targetMat = mat;
              const prevOwner = STEALTH_MATERIAL_OWNER.get(mat);
              if (prevOwner && prevOwner !== this) {
                targetMat = mat.clone();
                mutated = true;
              }
              STEALTH_MATERIAL_OWNER.set(targetMat, this);
              if (!seen.has(targetMat)) {
                seen.add(targetMat);
                collected.push(targetMat);
              }
              return targetMat;
            });
            if (mutated) mesh.material = nextArr;
          } else {
            let mat = mesh.material;
            if (!mat || mat.userData.__skipStealth) return;
            if ('__stealthOwner' in mat.userData) {
              delete mat.userData.__stealthOwner;
            }
            const prevOwner = STEALTH_MATERIAL_OWNER.get(mat);
            if (prevOwner && prevOwner !== this) {
              mat = mat.clone();
              mesh.material = mat;
            }
            STEALTH_MATERIAL_OWNER.set(mat, this);
            if (!seen.has(mat)) {
              seen.add(mat);
              collected.push(mat);
            }
          }
        });
      }
      this.cachedStealthMaterials = collected;
      this.stealthMaterialsDirty = false;
    }

    const restore = this.activeStealthAlpha >= 0.995 && this.activeStealthTint === null;
    for (let i = 0; i < this.cachedStealthMaterials.length; i++) {
      const mat = this.cachedStealthMaterials[i];
      if (!mat.userData.__baseStealth) {
        const stdMat = mat as THREE.MeshStandardMaterial;
        const shaderMat = mat as THREE.ShaderMaterial;
        const hasUniformOpacity =
          Boolean((mat as THREE.ShaderMaterial).isShaderMaterial) &&
          typeof shaderMat.uniforms?.opacity?.value === 'number';
        mat.userData.__baseStealth = {
          transparent: mat.transparent,
          opacity: mat.opacity,
          depthWrite: mat.depthWrite,
          colorHex:
            'color' in stdMat && stdMat.color && stdMat.color.isColor
              ? stdMat.color.getHex()
              : null,
          hasUniformOpacity,
          uniformOpacity: hasUniformOpacity ? Number(shaderMat.uniforms.opacity.value) : 1,
        };
      }
      const base = mat.userData.__baseStealth as {
        transparent: boolean;
        opacity: number;
        depthWrite: boolean;
        colorHex: number | null;
        hasUniformOpacity: boolean;
        uniformOpacity: number;
      };
      if (restore) {
        mat.transparent = base.transparent;
        mat.opacity = base.opacity;
        mat.depthWrite = base.depthWrite;
        if (base.hasUniformOpacity) {
          (mat as THREE.ShaderMaterial).uniforms.opacity.value = base.uniformOpacity;
        }
        if (base.colorHex !== null && 'color' in mat && (mat as THREE.MeshStandardMaterial).color?.isColor) {
          (mat as THREE.MeshStandardMaterial).color.setHex(base.colorHex);
        }
      } else {
        mat.transparent = true;
        mat.opacity = base.opacity * this.activeStealthAlpha;
        mat.depthWrite = base.depthWrite;
        if (base.hasUniformOpacity) {
          (mat as THREE.ShaderMaterial).uniforms.opacity.value =
            base.uniformOpacity * this.activeStealthAlpha;
        }
        if (base.colorHex !== null && 'color' in mat && (mat as THREE.MeshStandardMaterial).color?.isColor) {
          const colorObj = (mat as THREE.MeshStandardMaterial).color;
          colorObj.setHex(base.colorHex);
          if (this.activeStealthTint !== null) {
            colorObj.lerp(this.stealthTintScratch.setHex(this.activeStealthTint), 0.34);
          }
        }
      }
      // Perf: Do NOT set mat.needsUpdate = true when toggling mat.transparent!
      // Three.js WebGLPrograms.getParameters() does not depend on material.transparent;
      // forcing needsUpdate recompiles all 10-30 hero GLSL programs every bush entry/exit.
    }
  }

  public setEquippedSkin(skinId: string): void {
    const nextSkin = skinId || 'skin_default';
    const changed = this.equippedSkinId !== nextSkin;
    this.equippedSkinId = nextSkin;
    this.rig.applySkinOverride?.(this.equippedSkinId);
    if (changed) {
      this.cb.onFormChanged?.(this.slot);
    }
  }

  public setSkillVariants(v1Id: string, v2Id: string): void {
    const v1 = SKILL_VARIANTS.find((v) => v.id === v1Id && v.slot === 1);
    const v2 = SKILL_VARIANTS.find((v) => v.id === v2Id && v.slot === 2);
    this.skill1Variant = v1
      ? { rangeMult: v1.rangeMult, damageMult: v1.damageMult, cooldownMult: v1.cooldownMult }
      : { rangeMult: 1, damageMult: 1, cooldownMult: 1 };
    this.skill2Variant = v2
      ? { rangeMult: v2.rangeMult, damageMult: v2.damageMult, cooldownMult: v2.cooldownMult }
      : { rangeMult: 1, damageMult: 1, cooldownMult: 1 };
  }

  private recomputeMaxHp(keepGain: boolean): number {
    const prevMax = Math.max(1, this.maxHp);
    const pct = getFormHpBonusPct(this.formIndex);
    const baseAndRunes = this.spec.baseStats.hp + this.runeTotals.hpBonus;
    const nextMax = Math.max(
      400,
      Math.round(baseAndRunes * (1 + pct / 100) * (this.shipModifiers.hpMult || 1))
    );
    const delta = nextMax - prevMax;
    this.maxHp = nextMax;
    if (keepGain) {
      if (delta > 0) {
        this.hp = Math.min(nextMax, this.hp + delta);
        this.trailHp = Math.min(nextMax, Math.max(this.trailHp, this.hp));
      } else if (delta < 0) {
        this.hp = Math.min(this.hp, nextMax);
        this.trailHp = Math.min(this.trailHp, nextMax);
      }
    } else {
      const ratio = this.hp / prevMax;
      this.hp = Math.min(nextMax, Math.max(1, Math.round(nextMax * ratio)));
      this.trailHp = Math.max(
        this.hp,
        Math.min(nextMax, Math.round((this.trailHp / prevMax) * nextMax))
      );
    }
    return pct;
  }

  public setEquippedRunes(
    runeIds?: readonly (string | null)[] | null,
    runeLevels?: Record<string, number>,
    unlockedRings?: number
  ): void {
    if (runeIds !== undefined) {
      this.equippedRuneIds = normalizeRuneSlots(runeIds);
    }
    if (runeLevels !== undefined) {
      this.equippedRuneLevels = { ...runeLevels };
    }
    if (unlockedRings !== undefined) {
      this.unlockedRuneRings = unlockedRings;
    }
    this.runeTotals = computeEquippedRuneTotals(
      this.equippedRuneIds,
      this.equippedRuneLevels,
      this.unlockedRuneRings
    );
    this.recomputeMaxHp(false);
  }

  public setEquippedScrolls(map?: Partial<Record<ScrollSlot, string>> | null): void {
    this.equippedScrollIds = map ? { ...map } : {};
  }

  public setEquippedCustomSkills(bindings?: readonly CustomSkillBinding[] | null): void {
    this.equippedCustomSkills = Array.isArray(bindings)
      ? bindings
          .filter((b): b is CustomSkillBinding => Boolean(b && b.skillId && b.keyCode))
          .map((b) => ({ ...b, skillId: b.skillId, keyCode: b.keyCode }))
      : [];
  }

  public setEquippedFormSkills(map: Record<string, CustomSkillBinding[]> = {}): void {
    const next: Record<string, CustomSkillBinding[]> = {};
    if (map && typeof map === 'object') {
      for (const [fKey, list] of Object.entries(map)) {
        if (!Array.isArray(list)) continue;
        next[fKey] = list
          .filter((b): b is CustomSkillBinding => Boolean(b && b.skillId && b.keyCode))
          .map((b) => ({ ...b, skillId: b.skillId, keyCode: b.keyCode }));
      }
    }
    this.equippedFormSkills = next;
  }

  private getActiveFormMatchKeys(): string[] {
    const keys: string[] = [];
    const pushUnique = (k?: string) => {
      if (k && !keys.includes(k)) keys.push(k);
    };
    const canonical = resolveCanonicalFormKey(this.currentForm.id, this.subMode);
    pushUnique(canonical);
    pushUnique(this.currentForm.id);
    if (this.isLuffyFighter() && this.isGear4Active()) {
      pushUnique(`${this.spec.id}_tier${this.formIndex}_${this.subMode}`);
      pushUnique(`luffy_gear4_${this.subMode}`);
      pushUnique('luffy_gear4');
    }
    if (this.isLuffyFighter() && this.isGear5Active()) {
      pushUnique('luffy_gear5');
    }
    pushUnique(`${this.spec.id}_tier${this.formIndex}`);
    // Bindings saved before the two Luffys were split carry the old form names
    if ((this.spec.id as string) === 'luffy' && this.formIndex > 0) pushUnique(`luffy_gear${this.formIndex + 1}`);
    if (this.formIndex === 0) {
      pushUnique(`${this.spec.id}_base`);
      if (this.isLuffyFighter()) {
        pushUnique('luffy_base');
      }
    }
    if ((this.spec.id as string) === 'kaido') {
      if (this.formIndex === 0) pushUnique('kaido_base');
      else if (this.isKaidoDragonActive()) pushUnique('kaido_dragon');
      else if (this.isKaidoHybridActive()) pushUnique('kaido_hybrid');
      else if (this.isKaidoFlameDragonActive()) pushUnique('kaido_flamedragon');
    }
    if ((this.spec.id as string) === 'loki_elbaf') {
      if (this.formIndex === 0) pushUnique('loki_base');
      else if (this.formIndex === 1) pushUnique('loki_unchained');
      else if (this.formIndex === 2) pushUnique('loki_hybrid');
      else if (this.formIndex >= 3) {
        pushUnique('loki_dragon');
        pushUnique('loki_nidhoggr');
      }
    }
    pushUnique('ALL');
    return keys;
  }

  /**
   * Returns the merged & deduplicated list of custom skill bindings active for the
   * fighter's CURRENT transformation form (`Boundman` vs `Snakeman` vs `Gear 5`, `Asura` vs `KOH`,
   * `Loki` -> `Nidhoggr`, `Kaido` -> `Dragon`, etc.), giving form-specific bindings priority on key collisions!
   */
  public getActiveCustomSkills(): CustomSkillBinding[] {
    const matchKeys = this.getActiveFormMatchKeys();
    const matchSet = new Set<string>([...matchKeys, '*']);
    const usedKeys = new Set<string>();
    const usedSkills = new Set<string>();
    const result: CustomSkillBinding[] = [];

    // 1. Form-specific bindings in priority order: canonical formKey -> currentForm.id -> tierKey -> 'ALL'
    for (const fKey of matchKeys) {
      const formList = this.equippedFormSkills[fKey];
      if (!Array.isArray(formList)) continue;
      for (const b of formList) {
        if (!b || !b.skillId || !b.keyCode) continue;
        if (usedKeys.has(b.keyCode) || usedSkills.has(b.skillId)) continue;
        usedKeys.add(b.keyCode);
        usedSkills.add(b.skillId);
        result.push({ ...b, skillId: b.skillId, keyCode: b.keyCode });
      }
    }

    // 2. Character-wide bindings (filtering out any binding/skill whose formKey belongs to a different form)
    for (const b of this.equippedCustomSkills) {
      if (!b || !b.skillId || !b.keyCode) continue;
      if (usedKeys.has(b.keyCode) || usedSkills.has(b.skillId)) continue;
      const sk = getCustomSkillById(b.skillId);
      const bindingFormKey = (b as { formKey?: string }).formKey;
      const specFormKey =
        (sk as { formKey?: string; exclusiveFormKey?: string } | undefined)?.formKey ??
        (sk as { exclusiveFormKey?: string } | undefined)?.exclusiveFormKey;
      const effectiveFormKey = bindingFormKey || specFormKey;
      if (effectiveFormKey && !matchSet.has(effectiveFormKey)) {
        continue;
      }
      usedKeys.add(b.keyCode);
      usedSkills.add(b.skillId);
      result.push({ ...b, skillId: b.skillId, keyCode: b.keyCode });
    }

    return result;
  }

  public tryTriggerCustomSkillByKey(
    keyCode: string,
    opponentPos: THREE.Vector3,
    trainingInfiniteCooldowns = false,
    trainingInfiniteRage = false
  ): boolean {
    if (!keyCode) return false;
    const normalizedKey = normalizeCustomKeyCode(keyCode);
    const match = this.getActiveCustomSkills().find(
      (b) => normalizeCustomKeyCode(b.keyCode) === normalizedKey
    );
    if (!match) return false;
    return this.startCustomSkill(
      match.skillId,
      opponentPos,
      trainingInfiniteCooldowns,
      trainingInfiniteRage
    );
  }

  public setEquippedComboTechs(techIds?: readonly string[] | null): void {
    this.equippedComboTechs = Array.isArray(techIds) ? [...techIds] : [];
  }

  public setShipCombatModifiers(
    mods?: Partial<{
      hpMult: number;
      atkMult: number;
      defMult: number;
      speedMult: number;
      startingRageBonus: number;
      ultDmgMult: number;
    }> | null
  ): void {
    this.shipModifiers = {
      hpMult: Math.max(1, mods?.hpMult ?? 1),
      atkMult: Math.max(1, mods?.atkMult ?? 1),
      defMult: Math.max(1, mods?.defMult ?? 1),
      speedMult: Math.max(1, mods?.speedMult ?? 1),
      startingRageBonus: Math.max(0, mods?.startingRageBonus ?? 0),
      ultDmgMult: Math.max(1, mods?.ultDmgMult ?? 1),
    };
    this.recomputeMaxHp(false);
  }

  public get effectiveCombatStats() {
    const base = FIGHTER_CATALOG[this.spec.id]?.combatStats ?? FIGHTER_CATALOG.luffy.combatStats;
    const r = this.runeTotals;
    const ship = this.shipModifiers;
    const atkFactor = (base.attackPower / 118) * (1 + r.attackPct / 100) * ship.atkMult;
    const pct = getFormHpBonusPct(this.formIndex);
    const shipDefPct = Math.max(0, (ship.defMult - 1) * 100);
    return {
      maxHp: Math.max(
        400,
        Math.round((this.spec.baseStats.hp + r.hpBonus) * (1 + pct / 100) * ship.hpMult)
      ),
      attackMult: Number(atkFactor.toFixed(3)),
      defensePct: Math.min(58, base.defensePct + r.defensePct + shipDefPct),
      moveSpeedMult: (1 + r.moveSpeedPct / 100) * ship.speedMult,
      critRatePct: Math.min(85, base.critRatePct + r.critRatePct),
      critDamageMult: Number((base.critDamageMult + r.critDamagePct / 100).toFixed(2)),
      rageGainMult: Number((base.rageGainMult * (1 + r.rageGainPct / 100)).toFixed(3)),
      cooldownHastePct: Math.min(45, base.cooldownHastePct + r.cooldownHastePct),
      lifestealPct: r.lifestealPct,
      ultDmgMult: ship.ultDmgMult,
      critPassive: base.critPassive,
    };
  }

  public get hasCustomVrm(): boolean {
    return this.customVrm !== null || this.customUniversal !== null;
  }

  public get currentForm(): FormSpec {
    return this.spec.forms[this.formIndex] ?? this.spec.forms[0];
  }

  public get activeSkills(): Record<SkillSlot, SkillSpec> {
    const base = getActiveFormSkills(this.currentForm, this.subMode);
    if (
      !this.equippedScrollIds.W_U &&
      !this.equippedScrollIds.S_U &&
      !this.equippedScrollIds.S_I
    ) {
      return base;
    }
    return withSkillScrolls(base, this.spec.id, this.formIndex, this.equippedScrollIds).skills;
  }

  public get isGrounded(): boolean {
    const boundHover =
      this.isLuffyFighter() && this.isGear4Active() && this.subMode === 'boundman';
    return this.position.y <= (boundHover ? 0.35 : 0.05) && this.velocity.y <= 0.1;
  }

  public get isBlocking(): boolean {
    return this.state === 'guard' || this.state === 'perfect_guard';
  }

  public isPerfectGuardWindow(nowMs: number, windowMs = 200): boolean {
    return this.isBlocking && nowMs - this.guardStartTimeMs <= windowMs;
  }

  public get comboFinisherReady(): boolean {
    return this.comboHitCount >= COMBO_FINISHER_MIN_HITS;
  }

  public addRage(amount: number): void {
    if (amount <= 0) return;
    const scaled = amount * this.effectiveCombatStats.rageGainMult;
    const prevBars = getFilledRageBars(this.rage);
    this.rage = Math.min(this.maxRage, this.rage + scaled);
    const nextBars = getFilledRageBars(this.rage);
    this.haki = Math.min(this.maxHaki, this.haki + scaled * 0.45);
    if (nextBars > prevBars) {
      this.cb.onFloatingText(
        this.position,
        nextBars === 3 ? 'MAX RAGE · 3 BARS!' : `RAGE BAR ${nextBars}/3!`,
        nextBars === 3 ? '#fef08a' : '#fb923c',
        nextBars === 3 ? 1.15 : 0.92
      );
    }
  }

  public checkAndTriggerHpThresholds(): void {
    const res = evaluateHpThresholds(
      this.hp,
      this.maxHp,
      this.isAwakened,
      this.desperationReady,
      this.desperationUsed
    );
    this.isAwakened = res.isAwakened;
    this.desperationReady = res.desperationReady;

    if (res.justAwakened) {
      this.syncFamiliars();
      this.transformBurstTimer = 1.25;
      const awakenPalette = resolveHeroAuraPalette(
        this.spec.id,
        this.formIndex,
        this.currentForm.id,
        this.subMode,
        this.isAwakened,
        this.isMobaHero
      );
      this.vfx.spawnTransformationAwakeningBurst(
        this.position,
        awakenPalette.primaryHex,
        awakenPalette.secondaryHex,
        this.getRenderedWorldHeight(),
        awakenPalette.withHakiLightning,
        awakenPalette.isSteamOnly
      );
      if (this.isPreTimeskipLuffy()) {
        this.vfx.spawnSteamOrNikaClouds(this.position, 10, 0xffe4e6, 3.6);
        this.vfx.spawnShockwave(this.position, 0xffffff, 0.85, 6.2, 0.34);
      } else {
        this.vfx.spawnEnergyPillar(this.position, 0xf59e0b, 1.55, 14.5, 0.38);
        this.vfx.spawnHakiLightningBurst(this.position, 9, 0xf59e0b);
      }
      this.sound.playTransformBurst(2);
      this.cb.onAwakeningChanged?.(this.slot, true);
      this.cb.onBanner(
        'THỨC TỈNH! · CRISIS AWAKENING',
        `${this.spec.name} · +15% DMG · 1.5X NỘ · ${fillKeys('MỞ SIÊU CHIÊU [{awakened_super}]', getAppLanguage() === 'en')}`,
        '#fbbf24'
      );
      this.cb.onFloatingText(this.position, 'THỨC TỈNH! (+15% DMG)', '#fde047', 1.28);
    }

    if (res.justUnlockedDesperation) {
      this.vfx.spawn3DLightningArcs(this.position, 6, 0xef4444, 1.25);
      this.cb.onBanner(
        fillKeys('ĐƯỜNG CÙNG! · DESPERATION ART [{desperation}]', getAppLanguage() === 'en'),
        `${this.spec.name} · 0 NỘ · SÁT THƯƠNG CỰC ĐẠI (1 LẦN)!`,
        '#ef4444'
      );
      this.cb.onFloatingText(this.position, fillKeys('ĐƯỜNG CÙNG MỞ KHÓA [{desperation}]!', getAppLanguage() === 'en'), '#ef4444', 1.32);
    }
  }

  public resetForRound(spawnX: number, facingYaw: number, trainingMode: boolean): void {
    this.silenceSec=this.rootSec=0;
    const prevFormIndex = this.formIndex;
    this.lastStatusTextAt.clear();
    this.position.set(spawnX, 0, 0);
    this.velocity.set(0, 0, 0);
    this.facingYaw = facingYaw;
    this.formIndex = 0;
    this.mobaUnlockedTier = null;
    this.isMobaHero = false;
    this.dropGroundHeight=undefined;
    this.transformedTiersUsedThisRound = new Set<number>([0]);
    this.recomputeMaxHp(false);
    this.hp = this.maxHp;
    this.trailHp = this.maxHp;
    this.stamina = this.maxStamina;
    this.haki = trainingMode ? 100 : 40;
    this.rage = trainingMode
      ? 300
      : Math.min(this.maxRage, 100 + Math.round(this.shipModifiers.startingRageBonus));
    this.skillEnergy = 100;
    this.isAwakened = false;
    this.transformBurstTimer = 0;
    this.desperationReady = false;
    this.desperationUsed = false;
    this.subMode = 'boundman';
    this.state = 'idle';
    this.stateTimer = 0;
    this.lockedStateElapsedSec = 0;
    this.invulnTimer = 0;
    this.lastSignature=0;
    this.passive=createPassive();
    this.passiveMs=0;
    this.gesture=0;
    this.step=this.lastUltimate=undefined;
    if(this.serverStep)this.serverStep=null;
    this.serverPassive=undefined;
    this.passiveRing.mesh.visible=false;
    this.dropView?.update(undefined,this.vfx,0,0);
    this.hideSlamClub();
    this.stunCrown.mesh.visible=false;
    this.phantomCuts?.update(0,false);
    this.stunRemaining=this.stunReactionTimer=0;
    this.reaction.reset();
    this.restoreToss();
    this.toss.stop();
    this.hitFlashTimer = 0;
    this.dashTimer = 0;
    this.stealthTimer = 0;
    this.burnTimer = 0;
    this.slowTimer = 0;
    this.bleedTimer = 0;
    this.armorShredTimer = 0;
    this.wetTimer = 0;
    this.shipPoisonTimer = 0;
    this.shipPoisonDps = 0;
    this.shipPoisonTickAcc = 0;
    this.shipPoisonDualBurn = false;
    this.shipArmorBuffTimer = 0;
    this.shipArmorBuffPct = 0;
    this.shipAtkBuffTimer = 0;
    this.shipAtkBuffPct = 0;
    this.shipSpeedBuffTimer = 0;
    this.shipSpeedBuffPct = 0;
    this.shipDefShredTimer = 0;
    this.shipDefShredPct = 0;
    this.shipBastionAuraAcc = 0;
    this.heavyChargeTime = 0;
    this.comboChain = [];
    this.comboAnimStep = 0;
    this.comboHitCount = 0;
    this.comboDamage = 0;
    this.recentGuardDashTimer = 0;
    this.dashGuardJChainTimer = 0;
    this.jkiFeintWindowTimer = 0;
    this.jjloLauncherWindowTimer = 0;
    this.uiSkillChainWindowTimer = 0;
    this.lastMoveLabel = 'Ready';
    this.activeAttack = null;
    this.lastUltPrimaryHitCastId = 0;
    this.airJumpsLeft = this.getMaxAirJumps();
    for (let i = 0; i < SKILL_SLOTS.length; i++) {
      this.cooldowns[SKILL_SLOTS[i]] = 0;
    }
    this.customSkillCooldowns = {};

    this.elasticLimbs?.cancelAll();
    this.rig.applyFormVisual(0, this.subMode);
    if (this.equippedSkinId !== 'skin_default') {
      this.rig.applySkinOverride?.(this.equippedSkinId);
    }
    this.rig.setLimbStretch('none', 1);
    this.setStealthOpacity(1);
    this.rig.bodyPivot.rotation.set(0, 0, 0);
    this.rig.bodyPivot.position.set(0, 0, 0);
    this.yawDampState.yaw = this.facingYaw;
    delete this.yawDampState.__damp;
    this.prevLeanYaw = this.facingYaw;
    this.motionLean.pitch = 0;
    this.motionLean.roll = 0;
    delete this.motionLean.__damp;
    if (this.customUniversal) {
      this.customUniversal.container.rotation.x = 0;
      this.customUniversal.container.rotation.z = 0;
    }
    if (this.customVrm) {
      this.customVrm.container.rotation.z = 0;
    }
    this.secondaryMotion.resetState();
    this.syncScale();
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.facingYaw;
    this.cb.onAwakeningChanged?.(this.slot, false);
    if (prevFormIndex !== 0) {
      this.cb.onFormChanged?.(this.slot);
    }
  }

  public refillAll(): void {
    this.transformedTiersUsedThisRound = new Set<number>([0, this.formIndex]);
    this.hp = this.maxHp;
    this.trailHp = this.maxHp;
    this.stamina = this.maxStamina;
    this.haki = this.maxHaki;
    this.rage = this.maxRage;
    this.skillEnergy = this.maxSkillEnergy;
    this.isAwakened = false;
    this.transformBurstTimer = 0;
    this.desperationReady = false;
    this.desperationUsed = false;
    this.burnTimer = 0;
    this.slowTimer = 0;
    this.bleedTimer = 0;
    this.armorShredTimer = 0;
    this.wetTimer = 0;
    this.shipPoisonTimer = 0;
    this.shipPoisonDps = 0;
    this.shipPoisonTickAcc = 0;
    this.shipPoisonDualBurn = false;
    this.shipArmorBuffTimer = 0;
    this.shipArmorBuffPct = 0;
    this.shipAtkBuffTimer = 0;
    this.shipAtkBuffPct = 0;
    this.shipSpeedBuffTimer = 0;
    this.shipSpeedBuffPct = 0;
    this.shipDefShredTimer = 0;
    this.shipDefShredPct = 0;
    this.shipBastionAuraAcc = 0;
    this.elasticLimbs?.cancelAll();
    for (let i = 0; i < SKILL_SLOTS.length; i++) {
      this.cooldowns[SKILL_SLOTS[i]] = 0;
    }
    this.customSkillCooldowns = {};
    this.syncFamiliars();
    this.cb.onAwakeningChanged?.(this.slot, false);
  }

  private getEffectiveFormScale(): number {
    const rawScale = this.currentForm.multipliers.scale;
    if ((this.spec.id as string) === 'kaido') {
      if (this.isKaidoFlameDragonActive()) return Math.max(rawScale, 1.98);
      if (this.isKaidoDragonActive()) return Math.max(rawScale, 1.68);
      if (this.isKaidoHybridActive()) return Math.max(rawScale, 1.4);
    }
    return rawScale;
  }

  private buildFamiliarContext(): FamiliarUpdateContext {
    this.familiarCtx.formIndex = this.formIndex;
    this.familiarCtx.formId = this.currentForm.id;
    this.familiarCtx.maxFormTier = Math.max(0, this.spec.forms.length - 1);
    this.familiarCtx.isAwakened = this.isAwakened;
    this.familiarCtx.subMode = this.subMode;
    this.familiarCtx.state = this.state;
    this.familiarCtx.formScale = this.getEffectiveFormScale();
    const atk = this.activeAttack;
    this.familiarCtx.activeSkillName = atk?.skillSpec?.name ?? atk?.label ?? '';
    this.familiarCtx.activeSkillType = atk?.skillSpec?.type ?? '';
    this.familiarCtx.activeSkillBurn = Boolean(atk?.burn || atk?.skillSpec?.burn);
    this.familiarCtx.activeSkillLightning = Boolean(
      atk?.hakiLightning || atk?.skillSpec?.lightning || atk?.skillSpec?.hakiLightning
    );
    this.familiarCtx.activeSkillElapsed = atk ? atk.elapsed : 0;
    this.familiarCtx.activeSkillDuration = atk
      ? atk.startupSec + atk.activeSec + atk.recoverySec
      : 0;
    this.familiarCtx.targetDistance = this.lastOpponentDist;
    return this.familiarCtx;
  }

  public syncFamiliars(): void {
    if (!this.familiarsRig) return;
    this.familiarsRig.syncState(this.buildFamiliarContext());
  }

  public updateFamiliars(dt: number, elapsed?: number): void {
    if (!this.familiarsRig) return;
    if (elapsed !== undefined) {
      this.familiarElapsed = elapsed;
    } else {
      this.familiarElapsed += dt;
    }
    this.familiarsRig.update(dt, this.familiarElapsed, this.buildFamiliarContext());
  }

  public setFormIndex(targetTier: number, subMode?: Gear4SubMode): void {
    const clamped = Math.max(0, Math.min(this.spec.forms.length - 1, targetTier));
    this.formIndex = clamped;
    if (subMode !== undefined) {
      this.subMode = subMode;
    }
    this.rig.applyFormVisual(this.formIndex, this.subMode);
    if (this.slot === 1) this.sound.prepareVoices(this.spec.id, this.formIndex, this.subMode === 'snakeman');
    if (this.equippedSkinId !== 'skin_default') {
      this.rig.applySkinOverride?.(this.equippedSkinId);
    }
    this.syncScale();
    this.syncFamiliars();
  }

  public triggerTransformation(
    targetTier: number,
    opponent: Fighter,
    trainingInfiniteHaki = true,
    bypassTierLock = true
  ): boolean {
    return this.tryTransform(targetTier, opponent, trainingInfiniteHaki, bypassTierLock);
  }

  public dispose(): void {
    this.releaseStealthMaterialOwnership();
    this.passiveRing.dispose();
    this.dropView?.dispose();
    this.stunCrown.dispose();
    this.phantomCuts?.dispose();
    this.secondaryMotion.dispose();
    this.familiarsRig?.dispose();
    this.formAuraRig?.dispose();
    this.preTsRubberMat?.dispose();
    this.preTsGear2Mat?.dispose();
  }

  private dampFacingYaw(targetYaw: number, smoothTime: number, dt: number): void {
    if (dt <= 0) return;
    const safeDt = Math.min(0.05, dt);
    if (Math.abs(this.facingYaw - this.yawDampState.yaw) > 1e-4) {
      this.yawDampState.yaw = this.facingYaw;
      delete this.yawDampState.__damp;
    }
    dampAngle(this.yawDampState, 'yaw', targetYaw, smoothTime, safeDt, Infinity, undefined, 0.0005);
    this.facingYaw = this.yawDampState.yaw;
  }

  private computeSecondaryAuraIntensity(): number {
    if (this.state === 'ko') return 0;
    let aura = 0;
    if (this.formIndex > 0) {
      aura += 0.36 + Math.min(0.46, this.formIndex * 0.16);
    }
    if (this.isAwakened) {
      aura += 0.65;
    }
    if (this.transformBurstTimer > 0) {
      aura += Math.min(0.95, this.transformBurstTimer * 0.85);
    }
    if (this.state === 'transform' || this.state === 'ultimate') {
      aura += 0.85;
    } else if (this.state === 'skill' || this.state === 'charge_heavy') {
      aura += 0.42;
    } else if (this.state === 'dash') {
      aura += 0.32;
    }
    return Math.min(2.2, aura);
  }

  public syncScale(): void {
    const s = this.getEffectiveFormScale();
    const baseScale = this.rig.baseBodyScale ?? 1.06;
    const effScale = s * baseScale;
    this.rig.bodyPivot.scale.set(
      effScale * this.squashX,
      effScale * this.squashY,
      effScale * this.squashX
    );
    if (this.elasticLimbs) {
      this.elasticLimbs.group.scale.set(
        effScale * this.squashX,
        effScale * this.squashY,
        effScale * this.squashX
      );
    }
    const isLuffyBoundman =
      this.isLuffyFighter() && this.isGear4Active() && this.subMode === 'boundman';
    // Loki's 4 `.glb` forms (`5.65m`, `5.88m`, `6.28m`, `10.60m`) & Kaido's Dragon `.glb`s (`8.2m`, `9.2m`)
    // already normalize `modelHolder` to their exact canon form `targetHeight`, so avoid double-multiplying!
    const universalAlreadySizedToForm =
      (this.spec.id as string) === 'loki_elbaf' ||
      ((this.spec.id as string) === 'kaido' &&
        (this.isKaidoDragonActive() || this.isKaidoFlameDragonActive()));
    const vrmXz = isLuffyBoundman ? s * 1.22 : universalAlreadySizedToForm ? 1.0 : s;
    const vrmY = isLuffyBoundman ? s * 1.12 : universalAlreadySizedToForm ? 1.0 : s;
    if (this.customVrm) {
      this.customVrm.container.scale.set(
        vrmXz * this.squashX,
        vrmY * this.squashY,
        vrmXz * this.squashX
      );
    }
    if (this.customUniversal) {
      this.customUniversal.container.scale.set(
        vrmXz * this.squashX,
        vrmY * this.squashY,
        vrmXz * this.squashX
      );
    }
    this.familiarsRig?.syncState(this.buildFamiliarContext());
  }

  /**
   * Returns the fighter's live rendered world standing height in meters (`3.15m – 10.60m+`),
   * used for smart camera auto-framing on colossal characters (Big Mom, Kaido, Loki, Whitebeard, Daibutsu, Monster Chopper)
   * and height-synchronized strike VFX origins!
   */
  public getRenderedWorldHeight(): number {
    const s = this.getEffectiveFormScale();
    if (this.customUniversal) {
      const baseH = this.customUniversal.renderedHeight ?? 3.2;
      const isLuffyBoundman =
        this.isLuffyFighter() && this.isGear4Active() && this.subMode === 'boundman';
      const universalAlreadySizedToForm =
        (this.spec.id as string) === 'loki_elbaf' ||
        ((this.spec.id as string) === 'kaido' &&
          (this.isKaidoDragonActive() || this.isKaidoFlameDragonActive()));
      const multY = isLuffyBoundman ? s * 1.12 : universalAlreadySizedToForm ? 1.0 : s;
      return baseH * multY;
    }
    if ((this.spec.id as string) === 'loki_elbaf') {
      return this.formIndex >= 3
        ? 10.6
        : this.formIndex === 2
          ? 6.05
          : this.formIndex === 1
            ? 5.68
            : 5.45;
    }
    if ((this.spec.id as string) === 'kaido') {
      if (this.isKaidoFlameDragonActive()) return 9.2;
      if (this.isKaidoDragonActive()) return 8.2;
    }
    if ((this.spec.id as string) === 'bigmom_soul') {
      return (this.formIndex >= 1 ? 5.65 : 5.25) * s;
    }
    return 3.18 * (this.rig.baseBodyScale ?? 1.06) * s;
  }

  private autoFaceEnemyInRange = true;

  public setAutoFaceEnemyInRange(enabled: boolean): void {
    this.autoFaceEnemyInRange = Boolean(enabled);
  }

  public faceTarget(targetPos: THREE.Vector3): void {
    const dx = targetPos.x - this.position.x;
    const dz = targetPos.z - this.position.z;
    if (dx * dx + dz * dz > 0.01) {
      this.facingYaw = Math.atan2(dx, dz);
    }
  }

  /** What a move toward a place meets first. Set for the hero of this player in the 5v5. */
  public onTheWay: ((to: THREE.Vector3) => THREE.Vector3 | null) | null = null;

  /** Where the hero's feet are, for a move that goes on while it runs. In the 5v5 `position.y` counts from the ground it stands on. */
  private readonly feet = ((f: Fighter) => ({
    get x() { return f.position.x; },
    get y() { return f.position.y + (f.vfx.floorAt?.(f.position.x, f.position.z) ?? 0); },
    get z() { return f.position.z; },
  }))(this);

  /** How far the fists of a barrage fly right now. */
  private get barrageReach(): number {
    const range=this.activeAttack?.range ?? 14;
    return Math.min(this.lastOpponentDist+.35, this.isMobaHero ? mobaAttackReach(range) : range);
  }

  /** Has the move drawn in this hero's own way, ending on the first body in its way. Gives its length in metres; 0: there is no drawing for it. */
  private readonly jaws = new THREE.Vector3();
  /** The place between a dragon's jaws, where its breath comes out. Null for everybody who has no such mouth. */
  private readonly mouth = (): THREE.Vector3 | null => {
    const jaw = this.customUniversal?.strikeNodes?.head, tip = jaw && JAWS[jaw.name];
    if (tip) { jaw.updateWorldMatrix(true, false); return jaw.localToWorld(this.jaws.set(tip[0], tip[1], tip[2])); }
    if (!this.customUniversal && this.rig.lokiNidhogg?.root.visible) return this.rig.lokiNidhogg.headGroup.localToWorld(this.jaws.set(0, 0, 0.85));
    const h = this.getRenderedWorldHeight(), out = Math.min(3, 0.4 * h);
    return this.jaws.set(this.position.x + Math.sin(this.facingYaw) * out, this.position.y + Math.min(6.4, 0.65 * h), this.position.z + Math.cos(this.facingYaw) * out);
  };
  private get isDragon(): boolean { return this.spec.id === 'loki_elbaf' && this.formIndex === 3 || this.isKaidoDragonActive() || this.isKaidoFlameDragonActive(); }
  /** How far from the hero a blow of the given range is felt: in the big battle a little further than in a duel. */
  private strikeReach(range: number): number { return Math.min(this.reachCap, this.isMobaHero ? mobaAttackReach(range) : range); }
  private drawMove(slot: SkillSlot, aim: THREE.Vector3, startup: number, active: number, tier: number, rival?: THREE.Vector3, barrage = false, reach = 0, breath?: ActiveAttackData['breath'], rainRadius?: number, strikes?: { fan: number; lane: number }, contact?: ActiveAttackData['contact']): number {
    const height = this.getRenderedWorldHeight(), from = this.position, ax = aim.x - from.x, az = aim.z - from.z, far = Math.max(1, reach / Math.max(0.1, Math.hypot(ax, az)));
    // In a duel a blow meets whoever stands in its way within its reach, also beyond the place that is pointed at.
    const to = rainRadius ? aim : breath ? new THREE.Vector3(from.x + Math.sin(breath.yaw) * breath.length, from.y, from.z + Math.cos(breath.yaw) * breath.length)
      : this.onTheWay?.(aim) ?? (rival && firstOnTheWay(from.x, from.z, from.x + ax * far, from.z + az * far, [rival])) ?? aim;
    return this.vfx.castMove({
      id: this.spec.id, form: this.formIndex, snake: this.subMode === 'snakeman', slot: DRAWN_AS[slot], at: this.feet, height,
      to, startup, active, tier, contact, tint: this.outfitTint, radius: rainRadius ?? (slot === 'O_ult' ? 3.8 : undefined), range: reach || undefined, breath, wide: this.isMobaHero,
      // Whoever stands beyond the reach of the blow is not hurt, so nothing may be drawn over them.
      within: strikes && { fan: strikes.fan + SKILL_BODY, lane: strikes.lane + SKILL_BODY, wide: SKILL_LANE },
      prey: barrage ? () => ({ x: from.x + Math.sin(this.facingYaw) * this.barrageReach, z: from.z + Math.cos(this.facingYaw) * this.barrageReach }) : undefined,
      hand: () => this.activeAttack ? this.sampleStrikeSource(this.activeAttack, this.facingYaw, height) : null,
    }) ? Math.max(2.8, Math.hypot(to.x - from.x, to.z - from.z)) : 0;
  }
  /** This hero as one of the three in a joint ultimate. */
  public unionHero(): UnionHero {
    const height = this.getRenderedWorldHeight();
    return { id: this.spec.id, form: this.formIndex, snake: this.subMode === 'snakeman', tint: this.outfitTint, at: this.feet, height, hidden: !this.rig.root.visible,
      hand: () => this.activeAttack ? this.sampleStrikeSource(this.activeAttack, this.facingYaw, height) : null, mouth: this.isDragon ? this.mouth : undefined };
  }
  /**
   * Has an aimed R (or, with `plan`, a further press of it) drawn in this hero's own way, from the first breath to the last blow.
   * Gives its length in metres; 0: there is no drawing for it.
   */
  private drawUltimate(cast: UltimateCast, ground: number, late: number, plan?: StepPlan): number {
    const { spec, origin, target } = cast, height = this.getRenderedWorldHeight(), line = spec.shape === 'line' || spec.shape === 'cone';
    // A weapon called back, a fist that turns in the air, a double that goes off: these start where they are, not from the hero.
    const away = plan && (plan.kind === 'recall' && !plan.self || plan.kind === 'bend' || plan.kind === 'decoy');
    return this.vfx.castUltimate({
      id: this.spec.id, form: this.formIndex, snake: this.subMode === 'snakeman', stage: plan && (cast.stage ?? 2), also: cast.also, facing: this.castAimYaw,
      at: away ? { x: origin.x, y: ground, z: origin.z } : this.feet, from: origin, height, to: { x: target.x, y: ground, z: target.z },
      tint: this.outfitTint, late, hidden: !this.rig.root.visible, path: spec.motion === 'cast' ? undefined : (part) => ultimateTravel(cast, part),
      zone: { shape: spec.shape, motion: spec.motion, radius: spec.radius, range: spec.range, tail: spec.tail, mouth: spec.mouth, windup: spec.windup, beats: spec.channel?.pulses ?? 1, gap: spec.channel?.interval ?? 0, stream: line && spec.theme === 'beam' && !!spec.channel },
      // A ray that is turned while it burns.
      aim: steerRate(spec) ? () => target : undefined,
      hand: away ? undefined : () => this.activeAttack ? this.sampleStrikeSource(this.activeAttack, this.facingYaw, height) : null,
      mouth: this.isDragon && !away ? this.mouth : undefined,
    }) ? Math.max(2.8, Math.hypot(target.x - origin.x, target.z - origin.z)) : 0;
  }
  /** Has one press of a Q/E chain, or one charged click, drawn in this hero's own way: its first blow falls in `T` seconds. */
  public drawFollow(s: FollowStrike, T: number, blows: number, gap: number): void {
    const { kind, range, radius, own } = s.spec, height = this.getRenderedWorldHeight(), line = kind === 'wave' || kind === 'pierce' || kind === 'reach';
    // Lines run their whole length, or end on the first body in their way.
    const end = line || kind === 'cleave' ? _tmpDrawn.set(s.fromX + s.dirX * range, 0, s.fromZ + s.dirZ * range) : _tmpDrawn.set(s.impactX, 0, s.impactZ), to = line && this.onTheWay?.(end) || end;
    const contact = line && this.activeAttack?.follow === s
      ? (this.activeAttack.contact = { pending: false, waited: 0 }) : undefined;
    this.vfx.castFollow({
      contact,
      id: this.spec.id, form: this.formIndex, snake: this.subMode === 'snakeman', band: s.band, step: s.step ?? 0, kind, T, blows, gap, range, radius: radius || undefined, own,
      moves: chainMoves(kind), hops: s.hops, way: s.path, at: this.feet, from: { x: s.fromX, z: s.fromZ }, facing: Math.atan2(s.dirX, s.dirZ), height, to: { x: to.x, y: 0, z: to.z }, tint: this.outfitTint, mouth: this.isDragon ? this.mouth : undefined,
      hand: () => this.activeAttack ? this.sampleStrikeSource(this.activeAttack, this.facingYaw, height) : null,
    });
  }
  /** A blow of a computer player, whose reach the server decides. */
  public reachCap = Infinity;
  private ultGround = 0;
  private ultLate = 0;
  /** How long a dragon's breath burns: as long as it does harm. */
  private breathSec(slot: SkillSlot, skill: SkillSpec): number | undefined {
    if (slot === 'O_ult' || !this.isDragon || !/beam|breath/.test(skill.type)) return undefined;
    return this.isKaidoFlameDragonActive() ? 1.12 : 0.92;
  }
  /** Shows a blow of this hero landing: 0 light, 1 heavy, 2 skill, 3 ultimate. */
  public drawBlow(at: THREE.Vector3, yaw: number, power: 0 | 1 | 2 | 3, haki: boolean): void {
    this.vfx.heroHit({ id: this.spec.id, form: this.formIndex, snake: this.subMode === 'snakeman', tint: this.outfitTint, at, yaw, power, haki });
  }

  private isZoroWE(slot?: SkillSlot): boolean {
    return slot === 'W_I' && (this.spec.id === 'zoro' || this.spec.id === 'zoro_pre_ts');
  }

  /** `preferEnemy`: looks for a foe even with auto-face off, 'any' also one behind a running hero. `strike`: a plain blow, which turns to whoever is near. */
  private beginAim(opponentPos: THREE.Vector3, reach: number, preferEnemy: boolean | 'any' = false, ground=false, strike=false): THREE.Vector3 {
    if (!this.aimDirector) {
      if (!preferEnemy && this.slot === 1 && !this.autoFaceEnemyInRange) {
        const dist = reach > 0 ? reach : 6;
        this.castAimPos.set(
          this.position.x + Math.sin(this.facingYaw) * dist,
          opponentPos.y,
          this.position.z + Math.cos(this.facingYaw) * dist
        );
        this.castAimOrigin.copy(this.position);
        this.castAimYaw = this.facingYaw;
        return this.castAimPos;
      }
      return opponentPos;
    }
    this.castAimPos.copy(this.aimDirector(reach,preferEnemy,ground,strike));
    this.castAimOrigin.copy(this.position);
    const dx = this.castAimPos.x - this.position.x;
    const dz = this.castAimPos.z - this.position.z;
    this.castAimYaw = dx * dx + dz * dz > 0.01 ? Math.atan2(dx, dz) : this.facingYaw;
    return this.castAimPos;
  }

  public getForwardVector(out: THREE.Vector3): THREE.Vector3 {
    return out.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
  }

  /** The colour the outfit gives its wearer's effects. */
  private get outfitTint(): number | undefined {
    const id = this.equippedSkinId;
    return id && id !== 'skin_default' ? SKIN_CATALOG.find((s) => s.id === id)?.visualOverride?.vfxPrimaryHex : undefined;
  }
  public getFormAccentHex(): number {
    return this.outfitTint ?? this.getFormSyncProfile().trailPrimaryHex;
  }

  private spawnFormSyncedStrikeVfx(
    origin: THREE.Vector3,
    sideSign: 1 | -1,
    isHeavy: boolean,
    isSkill: boolean,
    profile: FormSyncProfile
  ): void {
    switch (profile.vfxTheme) {
      case 'gear5_nika_toon_haki':
        this.vfx.spawnGear5ToonStarBurst(origin, isSkill ? 1.12 : isHeavy ? 0.94 : 0.74);
        this.vfx.spawnHakiLightningBurst(origin, isSkill ? 6 : isHeavy ? 4 : 2, 0xb91c1c);
        break;
      case 'boundman_spring_haki':
        this.vfx.spawnShockwave(
          origin,
          0xffffff,
          0.42,
          isHeavy || isSkill ? 5.2 : 3.4,
          0.2,
          Math.PI * 0.5
        );
        this.vfx.spawnShockwave(
          origin,
          0xdc2626,
          0.35,
          isHeavy || isSkill ? 4.4 : 2.8,
          0.18,
          Math.PI * 0.5
        );
        if (isHeavy || isSkill) {
          this.vfx.spawnHakiLightningBurst(origin, 4, 0xb91c1c);
        }
        break;
      case 'snakeman_python_haki':
        if (isHeavy || isSkill) {
          this.vfx.spawnHakiLightningBurst(origin, isSkill ? 5 : 3, 0xb91c1c);
        }
        break;
      case 'gear2_jet_steam':
        this.vfx.spawnSteamOrNikaClouds(origin, isHeavy || isSkill ? 4 : 2, 0xffd6e0, 1.5);
        break;
      case 'zoro_asura_nine':
        this.vfx.spawnSlashArc3D(
          origin,
          this.facingYaw,
          0x9333ea,
          isHeavy || isSkill ? 1.65 : 1.32,
          0.52
        );
        this.vfx.spawnSlashArc3D(
          origin,
          this.facingYaw,
          0x4c1d95,
          isHeavy || isSkill ? 1.58 : 1.26,
          -0.52
        );
        break;
      case 'zoro_koh_hellfire_haki':
        this.vfx.spawnSlashArc3D(
          origin,
          this.facingYaw,
          0x00ff88,
          isHeavy || isSkill ? 1.72 : 1.38,
          sideSign * 0.46
        );
        this.vfx.spawnHakiLightningBurst(origin, isSkill ? 8 : isHeavy ? 6 : 4, 0xff002b);
        break;
      case 'sanji_diable_flame':
        this.vfx.spawnSlashArc3D(
          origin,
          this.facingYaw,
          0xf97316,
          isHeavy || isSkill ? 1.48 : 1.24,
          sideSign * -0.45
        );
        this.vfx.spawnSlashArc3D(
          origin,
          this.facingYaw,
          0xef4444,
          isHeavy || isSkill ? 1.34 : 1.12,
          sideSign * 0.32
        );
        if (!this.isGrounded) {
          this.vfx.spawnSkyWalkRings(this.position, 0xf97316);
        }
        break;
      case 'sanji_ifrit_plasma':
        this.vfx.spawnSlashArc3D(
          origin,
          this.facingYaw,
          0x00e5ff,
          isHeavy || isSkill ? 1.62 : 1.34,
          sideSign * -0.48
        );
        this.vfx.spawn3DLightningArcs(origin, isHeavy || isSkill ? 6 : 4, 0x00e5ff, 1.18);
        this.vfx.spawnSoruVanishBurst(this.position, 0x00e5ff);
        if (!this.isGrounded) {
          this.vfx.spawnSkyWalkRings(this.position, 0x00e5ff);
        }
        break;
      case 'kaido_hybrid_haki':
        this.vfx.spawnShockwave(
          origin,
          0xa855f7,
          0.52,
          isHeavy || isSkill ? 5.8 : 3.8,
          0.24,
          Math.PI * 0.5
        );
        this.vfx.spawnHakiLightningBurst(origin, isHeavy || isSkill ? 8 : 5, 0xff002b);
        break;
      case 'kaido_dragon_flame':
        if (profile.conquerorLightning) {
          this.vfx.spawnShockwave(
            origin,
            0xa855f7,
            0.52,
            isHeavy || isSkill ? 5.8 : 3.8,
            0.24,
            Math.PI * 0.5
          );
          this.vfx.spawnHakiLightningBurst(origin, isHeavy || isSkill ? 8 : 5, 0xff002b);
        }
        break;
      default:
        if (profile.conquerorLightning && (isHeavy || isSkill)) {
          this.vfx.spawnHakiLightningBurst(origin, isSkill ? 7 : 5, profile.conquerorGlowHex);
        }
        break;
    }
  }

  public canAct(): boolean {
    return (
      this.state === 'idle' ||
      this.state === 'move' ||
      this.state === 'jump' ||
      this.state === 'guard'
    );
  }

  public canHitCancel(): boolean {
    if (!this.activeAttack) return false;
    return this.activeAttack.didHitEnemy && !this.activeAttack.isUltimate;
  }

  public getMaxAirJumps(): number {
    const cid = this.spec.id as string;
    if (this.isSanjiFighter()) return 3;
    if (this.isLuffyFighter() && this.isGear5Active()) return 2;
    if (cid === 'bigmom_soul' && this.formIndex >= 1) return 2;
    if (
      cid === 'marco_phoenix' ||
      cid === 'doflamingo_string' ||
      cid === 'kizaru_light' ||
      cid === 'enel_god' ||
      (this.isLuffyFighter() && this.isGear4Active()) ||
      this.isKaidoDragonActive() ||
      this.isKaidoFlameDragonActive() ||
      (cid === 'loki_elbaf' && this.formIndex >= 2)
    ) {
      return 2;
    }
    return 1;
  }

  public tryJump(moveDir?: THREE.Vector3): boolean {
    if (
      this.state === 'hitstun' ||
      this.state === 'launched' ||
      this.state === 'knockdown' ||
      this.state === 'transform' ||
      this.state === 'ultimate' ||
      this.state === 'ringout' ||
      this.state === 'ko'
    ) {
      return false;
    }

    // Clean, responsive jump-canceling out of guard, dash, and normal attack recovery / hit-cancel!
    if (this.state === 'guard' || this.state === 'perfect_guard') {
      this.stopGuard();
    }
    if (this.state === 'dash') {
      this.dashTimer = 0;
    }
    if (this.activeAttack) {
      if (this.activeAttack.isUltimate) return false;
      if (
        this.canHitCancel() ||
        this.activeAttack.elapsed >=
          this.activeAttack.startupSec + this.activeAttack.activeSec * 0.75
      ) {
        this.activeAttack = null;
        this.rig.setLimbStretch('none', 1);
        this.elasticLimbs?.cancelAll();
      } else {
        return false;
      }
    }

    const isNika = this.isLuffyFighter() && this.isGear5Active();
    const cid = this.spec.id as string;
    const isAwakenedBigMom = cid === 'bigmom_soul' && this.formIndex >= 1;
    const baseSpd = this.isMobaHero ? this.riftSpeed :
      this.spec.baseStats.speed *
      this.currentForm.multipliers.speed *
      this.effectiveCombatStats.moveSpeedMult;

    if (moveDir && moveDir.lengthSq() > 0.01) {
      _tmpDir.copy(moveDir).setY(0);
      if (_tmpDir.lengthSq() > 0.001) {
        _tmpDir.normalize();
        this.velocity.x = _tmpDir.x * baseSpd * 1.1;
        this.velocity.z = _tmpDir.z * baseSpd * 1.1;
        this.facingYaw = Math.atan2(_tmpDir.x, _tmpDir.z);
      }
    }

    if (this.isGrounded) {
      this.velocity.y = Math.max(13.8, this.spec.baseStats.jump * (isNika ? 1.12 : 1.04));
      this.airJumpsLeft = this.getMaxAirJumps();
      this.state = 'jump';
      this.squashX = 0.82;
      this.squashY = 1.24;
      this.sound.playDash();
      this.vfx.spawnJumpTakeoffStreak(this.position, this.getFormAccentHex(), false, isNika);
      this.cb.onLogInput?.(this.slot, 'SPACE', 'Jump');
      return true;
    }

    if (this.airJumpsLeft > 0) {
      this.airJumpsLeft--;
      this.velocity.y = Math.max(12.8, this.spec.baseStats.jump * (isNika ? 1.05 : 0.96));
      this.state = 'jump';
      this.squashX = 0.84;
      this.squashY = 1.2;
      this.sound.playDash();
      if (isNika) {
        this.vfx.spawnJumpTakeoffStreak(this.position, 0xffffff, true, true);
        this.cb.onFloatingText(this.position, 'NIKA SKY BOUNCE!', '#fef08a', 0.92);
      } else if (this.isSanjiFighter()) {
        this.vfx.spawnSkyWalkRings(
          this.position,
          this.formIndex >= 2 ? 0x38bdf8 : 0xfbbf24
        );
        this.cb.onFloatingText(this.position, 'SKY WALK!', '#38bdf8', 0.88);
      } else if (isAwakenedBigMom) {
        this.vfx.spawnJumpTakeoffStreak(this.position, 0xe879f9, true, false);
        this.vfx.spawn3DLightningArcs(this.position, 4, 0xfacc15, 0.95);
        this.cb.onFloatingText(this.position, 'ZEUS CLOUD!', '#f0abfc', 0.92);
      } else {
        this.vfx.spawnJumpTakeoffStreak(this.position, this.getFormAccentHex(), true, false);
      }
      this.cb.onLogInput?.(this.slot, 'SPACE', 'Air Jump');
      return true;
    }
    return false;
  }

  public tryDash(moveDir: THREE.Vector3, opponentPos: THREE.Vector3): boolean {
    if (this.stamina < 16) return false;
    if (!this.canAct() && !this.canHitCancel()) return false;

    this.stamina = Math.max(0, this.stamina - 16);
    this.activeAttack = null;
    this.state = 'dash';
    this.dashTimer = 0.2;
    this.invulnTimer = Math.max(this.invulnTimer, 0.14);

    if (moveDir.lengthSq() > 0.04) {
      this.dashDir.copy(moveDir).normalize();
      this.facingYaw = Math.atan2(this.dashDir.x, this.dashDir.z);
    } else {
      this.faceTarget(this.aimDirector ? this.aimDirector(0) : opponentPos);
      this.getForwardVector(this.dashDir);
    }

    _tmpOrigin.set(this.position.x, this.position.y + 1.35, this.position.z);
    this.vfx.spawnSonicCone(_tmpOrigin, this.facingYaw, this.getFormAccentHex(), 1.35, 18);
    if (this.spec.id === 'sanji' && this.formIndex === 2) {
      this.stealthTimer = 0.35;
      this.setStealthOpacity(0.18);
      this.vfx.spawnFireExplosion(this.position, 0x38bdf8, 0.65);
    } else {
      this.vfx.spawnSteamOrNikaClouds(this.position, 4, this.getFormAccentHex(), 2.4);
    }
    this.sound.playDash();
    this.recentGuardDashTimer = 0.72;
    this.lastMoveLabel = 'Soru Dash';
    this.cb.onLogInput?.(this.slot, 'SHIFT', 'Soru Dash');
    return true;
  }

  public startGuard(nowMs: number): void {
    // Allow J -> K guard-feint cancel when 'combo_jki' is equipped!
    const canFeintBasic =
      this.equippedComboTechs.includes('combo_jki') &&
      this.state === 'attack' &&
      this.activeAttack &&
      !this.activeAttack.isSkill &&
      !this.activeAttack.isUltimate &&
      this.comboChain.length >= 1;
    if (!this.canAct() && !canFeintBasic) return;
    if (canFeintBasic) {
      this.activeAttack = null;
      this.rig.setLimbStretch('none', 1);
      this.jkiFeintWindowTimer = 0.85;
      this.vfx.spawnShockwave(this.position, 0xf97316, 0.45, 3.4, 0.2);
    }
    this.recentGuardDashTimer = 0.72;
    if (this.state !== 'guard') {
      this.guardStartTimeMs = nowMs;
      this.state = 'guard';
    }
  }

  public stopGuard(): void {
    if (this.state === 'guard' || this.state === 'perfect_guard') {
      this.state = this.isGrounded ? 'idle' : 'jump';
    }
  }

  public tryConquerorBurst(opponent: Fighter): boolean {
    if (this.haki < 35 || this.state === 'ko' || this.state === 'ultimate') return false;
    this.haki = Math.max(0, this.haki - 35);
    this.state = 'transform';
    this.stateTimer = 0.36;
    this.invulnTimer = 0.55;
    this.activeAttack = null;
    this.lastMoveLabel = "Conqueror's Burst";

    this.sound.playHakiClash();
    if (this.isPreTimeskipLuffy()) {
      this.vfx.spawnSteamOrNikaClouds(this.position, 10, 0xffffff, 4.2);
      this.vfx.spawnShockwave(this.position, 0xffffff, 0.95, 8.5, 0.36);
      this.cb.onGroundImpact?.(this.position, 5.2, 0xe2e8f0);
      this.cb.onCameraTrauma(0.65);
      this.cb.onFloatingText(this.position, 'SPIRIT BURST!', '#f8fafc', 1.25);
    } else {
      this.vfx.spawnHakiLightningBurst(this.position, 10, 0xdc2626);
      this.cb.onGroundImpact?.(this.position, 5.5, 0xdc2626);
      this.cb.onCameraTrauma(0.7);
      this.cb.onFloatingText(this.position, "CONQUEROR'S BURST!", '#ef4444', 1.25);
    }
    this.cb.onLogInput?.(this.slot, 'U + I', "Conqueror's Haki Burst");

    const dist = this.position.distanceTo(opponent.position);
    if (dist < 10.5 && opponent.invulnTimer <= 0) {
      _tmpDir.copy(opponent.position).sub(this.position).setY(0);
      if (_tmpDir.lengthSq() > 0.001) _tmpDir.normalize();
      else this.getForwardVector(_tmpDir);
      opponent.velocity.x = _tmpDir.x * 22;
      opponent.velocity.z = _tmpDir.z * 22;
      opponent.velocity.y = 7.5;
      opponent.state = 'launched';
      opponent.stateTimer = 0.65;
      opponent.activeAttack = null;
    }
    return true;
  }

  public tryTransform(
    targetTier: number,
    opponent: Fighter,
    trainingInfiniteHaki: boolean,
    bypassTierLock = false
  ): boolean {
    if (this.state === 'ko' || this.state === 'ultimate' || this.state === 'ringout') {
      return false;
    }
    const mobaForms = this.mobaUnlockedTier !== null;
    if (mobaForms && targetTier > (this.mobaUnlockedTier ?? 0) && targetTier < this.spec.forms.length) {
      this.emitThrottledStatusText(
        translate(getAppLanguage(), 'moba.formLocked', {
          level: MOBA_PROGRESSION.formUnlockLevels[targetTier - 1] ?? 15,
        }),
        '#a855f7',
        0.92,
        1500,
        'tier_locked'
      );
      return false;
    }
    const check = canTransformToForm(
      this.spec,
      targetTier,
      this.formIndex,
      this.haki,
      trainingInfiniteHaki || mobaForms,
      bypassTierLock ? 99 : this.maxUnlockedFormTier
    );
    if (!check.allowed || !check.form) {
      if (check.reason === 'tier_locked') {
        this.emitThrottledStatusText(
          `MỞ KHÓA THỨC TỈNH CẤP ${targetTier + 1} TRONG TƯỚNG!`,
          '#a855f7',
          0.92,
          1500,
          'tier_locked'
        );
      } else if (check.reason === 'insufficient_haki') {
        this.emitThrottledStatusText(
          `NEED ${check.form?.hakiCost ?? 0} HAKI`,
          '#f59e0b',
          0.9,
          1500,
          'need_haki'
        );
      }
      return false;
    }

    const prevFormIndex = this.formIndex;
    const prevHp = this.hp;
    const prevMaxHp = this.maxHp;
    this.formIndex = targetTier;
    this.recomputeMaxHp(false);
    // 3v3 HP is server-owned and switching is free: no heal surge / cooldown reset there.
    if (!mobaForms && targetTier > 0 && !this.transformedTiersUsedThisRound.has(targetTier)) {
      this.transformedTiersUsedThisRound.add(targetTier);
      const surgePct = getFormCurrentHpSurgePct(targetTier);
      const bonusHeal = Math.max(
        Math.round(prevHp * (surgePct / 100)),
        Math.round((this.maxHp - prevMaxHp) * 0.85)
      );
      this.maxHp = Math.max(this.maxHp, prevHp + bonusHeal);
      this.hp = Math.min(this.maxHp, prevHp + bonusHeal);
      this.trailHp = Math.max(this.trailHp, this.hp);
      this.cb.onFloatingText(
        this.position,
        `+${surgePct}% MÁU BIẾN HÌNH (+${this.hp - prevHp} HP)!`,
        '#22c55e',
        1.15
      );
    }
    this.peakFormIndex = Math.max(this.peakFormIndex, targetTier);
    this.activeAttack = null;
    this.elasticLimbs?.cancelAll();
    this.state = 'transform';
    this.stateTimer = targetTier === 0 ? 0.28 : 0.62;
    this.invulnTimer = 0.62;
    this.rig.applyFormVisual(this.formIndex, this.subMode);
    if (this.slot === 1) this.sound.prepareVoices(this.spec.id, this.formIndex, this.subMode === 'snakeman');
    if (this.equippedSkinId !== 'skin_default') {
      this.rig.applySkinOverride?.(this.equippedSkinId);
    }
    this.syncScale();
    if (this.isGrounded) {
      this.airJumpsLeft = this.getMaxAirJumps();
    }
    this.cb.onFormChanged?.(this.slot);
    this.lastMoveLabel = check.form.name;

    // Reset skill cooldowns on awakening so new form skills are ready immediately!
    for (let i = 0; i < SKILL_SLOTS.length; i++) {
      const k = SKILL_SLOTS[i];
      if (k !== 'O_ult' && !mobaForms) this.cooldowns[k] = 0;
    }

    const accent = this.getFormAccentHex();
    const accentCss = '#' + accent.toString(16).padStart(6, '0');

    if (targetTier === 0) {
      this.transformBurstTimer = 0;
      this.sound.stopGear5Drums();
      if (prevFormIndex > 0) {
        this.vfx.spawnSteamOrNikaClouds(this.position, 5, 0xe2e8f0, 2.2);
        this.cb.onLogInput?.(this.slot, 'SHIFT+T', 'De-Transform');
      }
      return true;
    }

    this.transformBurstTimer = 1.25;
    const tfPalette = resolveHeroAuraPalette(
      this.spec.id,
      this.formIndex,
      this.currentForm.id,
      this.subMode,
      this.isAwakened,
      this.isMobaHero
    );
    this.vfx.spawnTransformationAwakeningBurst(
      this.position,
      tfPalette.primaryHex,
      tfPalette.secondaryHex,
      this.getRenderedWorldHeight(),
      tfPalette.withHakiLightning,
      tfPalette.isSteamOnly
    );

    const tfProfile = this.getFormSyncProfile();
    const isGear5Transform = this.isLuffyFighter() && this.isGear5Active();
    this.sound.playTransformBurst(targetTier);
    this.cb.onCameraZoom(this.position, this.facingYaw, 0.72, 6.2);
    this.cb.onCameraTrauma(
      tfProfile.transformCataclysm
        ? Math.max(0.72, targetTier >= 3 ? 0.82 : 0.72)
        : targetTier >= 3
          ? 0.82
          : 0.55
    );
    if (tfProfile.transformCataclysm) {
      this.vfx.spawnConquerorTransformCataclysm(
        this.position,
        isGear5Transform ? 11.5 : 10.0,
        tfProfile.conquerorGlowHex,
        isGear5Transform ? 10 : 8
      );
      this.cb.onImpactFrame('bw', isGear5Transform ? 85 : 55, true);
    }
    if (targetTier >= 3) {
      this.cb.onGroundImpact?.(this.position, 5.2, accent);
    }

    if (isGear5Transform) {
      this.sound.startGear5Drums();
      this.vfx.spawnEnergyPillar(this.position, 0xfef3c7, 1.9, 15, 0.52);
      this.vfx.spawnSteamOrNikaClouds(this.position, 10, 0xffffff, 3.8);
      this.vfx.spawnGear5ToonStarBurst(this.position, 1.15);
      this.cb.onBanner('GEAR 5 — SUN GOD NIKA!', 'NEW AWAKENED MOVESET UNLOCKED', '#fef08a');
    } else {
      this.sound.stopGear5Drums();
      if (!tfProfile.transformCataclysm && targetTier >= 2) {
        this.cb.onImpactFrame('bw', 70, true);
      }
      this.vfx.spawnEnergyPillar(
        this.position,
        accent,
        1.8 + targetTier * 0.35,
        15 + targetTier * 2.5,
        0.58
      );
      if (this.isLuffyFighter() && this.isGear2Active()) {
        this.sound.playGear2Steam();
        this.vfx.spawnShockwave(this.position, 0xffccd8, 0.75, 5.4, 0.3);
        _tmpOrigin.set(this.position.x, this.position.y + 1.42, this.position.z);
        this.vfx.spawnShockwave(_tmpOrigin, 0xffffff, 0.45, 3.6, 0.26);
        for (let rIdx = 0; rIdx < 10; rIdx++) {
          const rAng = (rIdx / 10) * Math.PI * 2;
          const isShoulderRing = rIdx % 2 === 1;
          _tmpAuraPos.set(
            this.position.x + Math.cos(rAng) * (isShoulderRing ? 0.42 : 0.56),
            this.position.y + (isShoulderRing ? 1.42 : 0.16),
            this.position.z + Math.sin(rAng) * (isShoulderRing ? 0.42 : 0.56)
          );
          this.vfx.spawnSprite('cloud', _tmpAuraPos, {
            color: rIdx % 2 === 0 ? 0xffffff : 0xffccd8,
            startScale: 0.16 + Math.random() * 0.08,
            endScale: 0.54 + Math.random() * 0.22,
            maxLife: 0.42,
            vel: _tmpAuraVel.set(
              Math.cos(rAng) * (isShoulderRing ? 1.6 : 2.3),
              isShoulderRing ? 2.4 : 1.5,
              Math.sin(rAng) * (isShoulderRing ? 1.6 : 2.3)
            ),
            opacity: 0.44,
          });
        }
        if (!this.isPreTimeskipLuffy()) {
          this.vfx.spawnHakiLightningBurst(this.position, 6, accent);
        }
      } else if (this.isPreTimeskipLuffy()) {
        this.vfx.spawnSteamOrNikaClouds(this.position, 12, 0xffffff, 4.2);
        this.vfx.spawnShockwave(this.position, 0xffffff, 0.9, 6.8, 0.32);
      } else {
        this.vfx.spawnHakiLightningBurst(this.position, 8, accent);
        this.vfx.spawnSteamOrNikaClouds(this.position, 8, accent, 3.8);
      }
      this.cb.onBanner(check.form.name.toUpperCase(), `${this.spec.name} · NEW FORM SKILLS`, accentCss);
    }

    this.cb.onLogInput?.(this.slot, `KEY ${targetTier + 1}`, check.form.name);

    const dist = this.position.distanceTo(opponent.position);
    if (dist < 8.5 && opponent.invulnTimer <= 0) {
      _tmpDir.copy(opponent.position).sub(this.position).setY(0);
      if (_tmpDir.lengthSq() > 0.001) _tmpDir.normalize();
      else this.getForwardVector(_tmpDir);
      opponent.velocity.x += _tmpDir.x * 13;
      opponent.velocity.z += _tmpDir.z * 13;
      opponent.velocity.y = Math.max(opponent.velocity.y, 4.5);
    }
    return true;
  }

  public tryToggleGear4SubMode(): boolean {
    if (!this.isLuffyFighter() || !this.isGear4Active()) return false;
    return this.trySetGear4SubMode(toggleGear4SubMode(this.subMode));
  }

  public trySetGear4SubMode(nextMode: Gear4SubMode): boolean {
    if (!this.isLuffyFighter() || !this.isGear4Active() || this.subMode === nextMode) return false;
    this.elasticLimbs?.cancelAll();
    this.subMode = nextMode;
    this.rig.applyFormVisual(this.formIndex, this.subMode);
    if (this.slot === 1) this.sound.prepareVoices(this.spec.id, this.formIndex, this.subMode === 'snakeman');
    this.syncScale();
    if (this.isGrounded) {
      this.airJumpsLeft = this.getMaxAirJumps();
    }
    this.cb.onFormChanged?.(this.slot);
    const subColor = this.subMode === 'snakeman' ? 0xf43f5e : 0xdc2626;
    this.vfx.spawnEnergyPillar(this.position, subColor, 2.2, 17, 0.5);
    this.vfx.spawnSteamOrNikaClouds(this.position, 8, subColor, 3.4);
    this.vfx.spawnHakiLightningBurst(this.position, 10, 0xff002b);
    this.sound.playGear2Steam();
    const label =
      this.subMode === 'boundman'
        ? 'GEAR 4: BOUNDMAN MOVESET!'
        : 'GEAR 4: SNAKEMAN MOVESET!';
    this.lastMoveLabel = label;
    this.cb.onFloatingText(this.position, label, '#f43f5e', 1.2);
    this.cb.onLogInput?.(this.slot, 'R', label);
    return true;
  }

  public startComboMove(
    rawMoveId: ExtendedComboMoveId,
    nextBtn: 'J' | 'L' | null,
    opponentPos: THREE.Vector3
  ): boolean {
    let moveKey: string = rawMoveId;
    const has7 = this.equippedComboTechs.includes('combo_7_gatling');
    const has6 = this.equippedComboTechs.includes('combo_6_hit') || has7;
    const has5 = this.equippedComboTechs.includes('combo_5_hit') || has6;

    // Auto-upgrade basic J chain to 5th, 6th, or 7th Gatling finisher when bought & equipped!
    if (nextBtn === 'J' && this.isGrounded) {
      const candidateSeq = [...this.comboChain, 'J'].join('');
      if (candidateSeq === 'JJJJJ' && has5) {
        moveKey = 'light_5_flurry';
      } else if (candidateSeq === 'JJJJJJ' && has6) {
        moveKey = 'light_6_apex';
      } else if (candidateSeq === 'JJJJJJJ' && has7) {
        moveKey = 'light_7_gatling';
      }
    }

    const extSpec = EXTENDED_COMBO_SPECS[moveKey];
    const isComboCancel =
      Boolean(extSpec && extSpec.techId !== 'combo_7_gatling') ||
      moveKey === 'combo_jju_burst' ||
      moveKey === 'combo_jjji_storm' ||
      moveKey === 'combo_jlu_meteor';
    const canChain =
      ((this.state === 'attack' || (isComboCancel && this.state === 'skill')) &&
        this.activeAttack &&
        this.activeAttack.elapsed >=
          this.activeAttack.startupSec +
            this.activeAttack.activeSec * (isComboCancel ? 0.22 : 0.48)) ||
      (isComboCancel && (this.state === 'guard' || this.state === 'perfect_guard'));

    if (!this.canAct() && !canChain && this.state !== 'dash') return false;

    const reachSpecRange =
      extSpec?.range ?? COMBO_MOVES[moveKey as ComboMoveId]?.range ?? COMBO_MOVES.light_1.range;
    opponentPos = this.beginAim(opponentPos, mobaAttackReach(reachSpecRange)+dropReach(this.passiveStatus?.drops), false, false, true);
    this.faceTarget(opponentPos);
    const speedBoost = Math.max(0.72, 1 / Math.sqrt(this.currentForm.multipliers.speed));
    const maxChainLen = has7 ? 7 : has6 ? 6 : has5 ? 5 : 4;

    if (extSpec) {
      return this.executeExtendedComboSpec(extSpec, moveKey, opponentPos, speedBoost);
    }

    const moveId = (moveKey in COMBO_MOVES ? moveKey : 'light_1') as ComboMoveId;
    const spec = COMBO_MOVES[moveId];

    // Track special combo-cancel windows (K/Dash -> J -> U, J+J+L -> O)
    if (
      moveId === 'soru_dash_strike' ||
      moveId === 'guard_counter' ||
      (nextBtn === 'J' && this.recentGuardDashTimer > 0)
    ) {
      this.dashGuardJChainTimer = 0.85;
      this.recentGuardDashTimer = 0;
    }
    if (moveId === 'sky_launcher') {
      this.jjloLauncherWindowTimer = 1.15;
    }

    if (isComboCancel) {
      this.comboChain = [];
      this.comboAnimStep = 0;
      this.comboResetTimer = 0.65;
    } else if (nextBtn) {
      this.comboChain.push(nextBtn);
      this.comboAnimStep = (this.comboAnimStep + 1) % 8;
      if (this.comboChain.length >= maxChainLen) {
        this.comboChain = [];
      }
      this.comboResetTimer = 0.88;
    }

    this.getForwardVector(_fwd);
    const baseFwdSpeed =
      moveId === 'soru_dash_strike'
        ? 20
        : moveId === 'advancing_breaker' || moveId === 'combo_jju_burst'
          ? 17
          : moveId === 'light_4_finisher' || moveId === 'light_5_flurry' || moveId === 'light_6_apex'
            ? 13
            : 7.5;
    const isLokiCombo = (this.spec.id as string) === 'loki_elbaf';
    const fwdSpeed = isLokiCombo ? baseFwdSpeed * 1.34 : baseFwdSpeed;
    this.velocity.x = _fwd.x * fwdSpeed;
    this.velocity.z = _fwd.z * fwdSpeed;
    if (
      isLokiCombo &&
      this.isGrounded &&
      (moveId === 'heavy_2_smash' || moveId === 'advancing_breaker' || moveId === 'light_4_finisher')
    ) {
      this.velocity.y = 4.8;
    }
    if (moveId === 'combo_jlu_meteor') {
      const actR = getActiveArenaRadius() - 1.5;
      this.position.set(
        THREE.MathUtils.clamp(opponentPos.x - _fwd.x * 1.4, -actR, actR),
        Math.max(this.position.y, 4.2),
        THREE.MathUtils.clamp(opponentPos.z - _fwd.z * 1.4, -actR, actR)
      );
      this.velocity.y = -11.5;
    } else if (moveId === 'combo_jju_burst') {
      this.velocity.y = 6.2;
    }

    // Character-aware choreography resolver: every combo step gets its own distinct anime movement & strikeSide!
    this.comboStrikeParity = (this.comboStrikeParity + 1) % 2;
    const { motionStyle, strikeSide } = this.resolveComboMoveChoreography(moveId);
    const isTwinFinisher =
      strikeSide === 0 ||
      moveId === 'light_4_finisher' ||
      moveId === 'light_6_apex' ||
      moveId === 'heavy_2_smash' ||
      isComboCancel;
    const isLegMove =
      moveId === 'sky_launcher' ||
      moveId === 'guard_crusher' ||
      moveId === 'rising_counter_sweep';
    const comboProfile = this.getFormSyncProfile();
    const comboLuffyMode = comboProfile.luffyFormMode ?? 'base';
    const isSnakemanZigzagCombo = comboLuffyMode === 'snakeman' && !isLegMove;
    const isSnakemanArmAlt =
      isSnakemanZigzagCombo &&
      !isTwinFinisher &&
      (moveId === 'soru_dash_strike' ||
        moveId === 'advancing_breaker' ||
        moveId === 'guard_counter');
    const sideSign: 1 | -1 = isSnakemanArmAlt
      ? this.comboStrikeParity === 1
        ? -1
        : 1
      : strikeSide === 0
        ? this.comboStrikeParity === 1
          ? -1
          : 1
        : strikeSide;

    const stretchLimb: ActiveAttackData['limbStretch'] =
      this.isLuffyFighter()
        ? isTwinFinisher
          ? 'bothArms'
          : isLegMove
            ? sideSign < 0
              ? 'leftLeg'
              : 'rightLeg'
            : sideSign < 0
              ? 'leftArm'
              : 'rightArm'
        : 'none';

    const groundSlam =
      moveId === 'heavy_2_smash' ||
      moveId === 'air_meteor_slam' ||
      moveId === 'haki_charged_unblockable' ||
      moveId === 'advancing_breaker' ||
      moveId === 'light_6_apex' ||
      moveId === 'combo_jlu_meteor';

    const catalogTechId =
      moveId === 'light_5_flurry'
        ? 'combo_5_hit'
        : moveId === 'light_6_apex'
          ? 'combo_6_hit'
          : moveId === 'combo_jju_burst'
            ? 'combo_jju'
            : moveId === 'combo_jjji_storm'
              ? 'combo_jjji'
              : moveId === 'combo_jlu_meteor'
                ? 'combo_jlu'
                : null;
    const catalogTech = catalogTechId ? getComboTechById(catalogTechId) : undefined;
    const resolvedBaseDmg = catalogTech
      ? Math.max(spec.baseDamage, catalogTech.bonusDamage)
      : spec.baseDamage;
    const hitsCount =
      moveId === 'combo_jjji_storm'
        ? 4
        : moveId === 'light_5_flurry' || moveId === 'combo_jju_burst'
          ? 2
          : 1;

    const rawDistToOpp = this.position.distanceTo(opponentPos);
    const baseComboRange =
      spec.range +
      (this.isLuffyFighter()
        ? 0.9
        : (this.spec.id as string) === 'kaido' || (this.spec.id as string) === 'loki_elbaf'
          ? 1.15
          : 0.45);

    this.state = isComboCancel ? 'skill' : 'attack';
    this.lastMoveLabel = catalogTech ? catalogTech.name : spec.label;
    this.activeAttack = {
      label: this.lastMoveLabel,
      isSkill: isComboCancel,
      isUltimate: false,
      comboMoveId: moveId,
      motionStyle,
      damage: hitsCount > 1 ? Math.max(12, Math.round(resolvedBaseDmg / hitsCount)) : resolvedBaseDmg,
      range: isSnakemanZigzagCombo
        ? Math.max(baseComboRange, Math.min(24.0, rawDistToOpp + 2.0))
        : baseComboRange,
      knockback: spec.knockback,
      launchY: spec.launchY,
      guardDamage: spec.guardDamage,
      hakiGain: spec.hakiGain,
      unblockable: Boolean(spec.unblockable),
      guardBreak:
        moveId === 'guard_crusher' ||
        moveId === 'advancing_breaker' ||
        moveId === 'combo_jjji_storm' ||
        moveId === 'light_6_apex' ||
        Boolean(spec.unblockable),
      superArmor:
        Boolean(spec.superArmor) || this.currentForm.multipliers.armor >= 0.35,
      burn:
        moveId === 'combo_jju_burst' ||
        moveId === 'combo_jlu_meteor' ||
        (this.isSanjiFighter() && this.formIndex >= 1) ||
        this.isKaidoFlameDragonActive() ||
        (this.spec.id as string) === 'ace_flame',
      hakiLightning:
        !this.isPreTimeskipLuffy() &&
        (moveId === 'light_6_apex' ||
          moveId === 'combo_jju_burst' ||
          moveId === 'combo_jjji_storm' ||
          Boolean(spec.unblockable) ||
          this.isKaidoHybridActive() ||
          this.formIndex >= 2),
      groundSlam,
      groundSlamTriggered: false,
      hitstopKey: spec.hitstopKey,
      startupSec: spec.startupSec * speedBoost,
      activeSec: spec.activeSec,
      recoverySec: spec.recoverySec * speedBoost,
      elapsed: 0,
      hitsRemaining: hitsCount,
      hitInterval: 0.065,
      nextHitTime: 0,
      didHitEnemy: false,
      projectileFired: false,
      reflectsProjectiles: false,
      limbStretch: stretchLimb,
      strikeSide,
      strikeApexVfxFired: false,
      totalHits: hitsCount,
      multiHitVfxTickIndex: 0,
    };

    const comboMoveDur =
      this.activeAttack.startupSec +
      this.activeAttack.activeSec +
      this.activeAttack.recoverySec;
    this.customUniversal?.playClip(isComboCancel ? 'skill' : 'attack', {
      durationSec: comboMoveDur,
      comboStep: this.comboAnimStep,
      retrigger: true,
      motionStyle: this.activeAttack.motionStyle,
      strikeSide: this.activeAttack.strikeSide,
    });

    // Trigger curved CatmullRomCurve3 elastic stretch on ALL Luffy combo strikes —
    // visibly alternating Left Fist -> Right Fist -> Left Fist -> Twin Bazooka!
    if (this.elasticLimbs && stretchLimb !== 'none') {
      const luffyTier = this.getLuffyVisualFormTier();
      const luffyMode = comboLuffyMode;
      const renderedHeight = this.getRenderedWorldHeight();
      const isQuickJab =
        moveId === 'light_1' ||
        moveId === 'light_2' ||
        moveId === 'light_3_rush' ||
        moveId === 'air_light_1' ||
        moveId === 'air_light_2' ||
        moveId === 'soru_dash_strike';
      const g3Scale =
        moveId === 'haki_charged_unblockable' || moveId === 'heavy_2_smash'
          ? 11.2
          : isQuickJab
            ? 5.8
            : 8.8;
      const reachDist = isSnakemanZigzagCombo
        ? THREE.MathUtils.clamp(rawDistToOpp + 0.5, 5.5, 23.5)
        : luffyMode === 'gear3'
          ? isQuickJab
            ? Math.min(8.2, this.activeAttack.range * 1.05)
            : Math.min(11.6, this.activeAttack.range * 1.12)
          : isQuickJab
            ? Math.min(6.4, this.activeAttack.range * 0.88)
            : Math.min(9.6, this.activeAttack.range * 0.94);
      if (luffyMode === 'gear3') {
        this.activeAttack.range = Math.max(this.activeAttack.range, reachDist + 0.8);
      }
      const snakemanBends = isSnakemanZigzagCombo
        ? rawDistToOpp > 15
          ? 4
          : rawDistToOpp > 8.5
            ? 3
            : 2
        : 0;
      const boundmanComboScale =
        moveId === 'haki_charged_unblockable' ||
        moveId === 'heavy_2_smash' ||
        moveId === 'air_meteor_slam' ||
        moveId === 'light_6_apex' ||
        moveId === 'light_4_finisher' ||
        isTwinFinisher
          ? 4.1
          : moveId === 'light_3_rush' ||
              moveId === 'light_5_flurry' ||
              moveId === 'advancing_breaker' ||
              moveId === 'sky_launcher' ||
              moveId === 'guard_crusher' ||
              moveId === 'rising_counter_sweep'
            ? 3.75
            : moveId === 'light_2' ||
                moveId === 'air_light_2' ||
                moveId === 'heavy_1' ||
                moveId === 'guard_counter'
              ? 3.25
              : 2.85;
      const comboGiantScale =
        luffyMode === 'boundman'
          ? boundmanComboScale
          : luffyMode === 'gear3'
            ? g3Scale
            : luffyMode === 'gear5'
              ? moveId === 'haki_charged_unblockable'
                ? 2.6
                : isTwinFinisher
                  ? 1.85
                  : 1.35
              : moveId === 'haki_charged_unblockable'
                ? 2.1
                : isTwinFinisher
                  ? 1.42
                  : 1.12;

      if (luffyMode === 'boundman') {
        this.squashX = 1.18;
        this.squashY = 0.86;
      }

      this.triggerLuffyElasticStretch(
        {
          limb: stretchLimb,
          reach: reachDist,
          startupSec: this.activeAttack.startupSec,
          activeSec: this.activeAttack.activeSec,
          recoverySec: Math.max(isQuickJab ? 0.16 : 0.24, this.activeAttack.recoverySec),
          formMode: luffyMode,
          renderedHeight,
          giantScale: comboGiantScale,
          hakiCoated:
            luffyMode === 'boundman' || luffyMode === 'snakeman'
              ? true
              : luffyMode === 'gear5'
                ? false
                : !this.isPreTimeskipLuffy() &&
                  (Boolean(spec.unblockable) ||
                    luffyMode === 'gear3' ||
                    (isTwinFinisher && (this.spec.id as string) === 'luffy_post_ts')),
          flaming: luffyMode === 'gear2',
          flameHex: luffyMode === 'gear2' ? 0xff6b8b : comboProfile.trailPrimaryHex,
          boundmanCompress: luffyMode === 'boundman',
          snakemanBends,
          onAirPopBend: snakemanBends > 0 ? this.handleSnakemanAirPopBend : undefined,
          spin360: isSnakemanZigzagCombo ? false : moveId === 'rising_counter_sweep',
          rearPullBazooka: isTwinFinisher,
          verticalAxeSlam: isLegMove && moveId === 'guard_crusher',
        },
        luffyTier
      );
      if (luffyMode === 'gear3' && (moveId === 'haki_charged_unblockable' || moveId === 'heavy_2_smash')) {
        this.vfx.spawnGear3BoneBalloonBurst(
          this.position,
          this.facingYaw,
          !this.isPreTimeskipLuffy(),
          false
        );
      }
      this.sound.playRubberSnap();
    }

    const strikeOrigin = _tmpOrigin.copy(this.position).setY(this.position.y + 1.75);
    const accent = this.getFormAccentHex();
    const isHeavyCombo =
      spec.hitstopKey === 'heavy' ||
      isTwinFinisher ||
      moveId === 'soru_dash_strike' ||
      moveId === 'advancing_breaker';
    if (!this.isPreTimeskipLuffy() && comboProfile.conquerorLightning && (isHeavyCombo || comboProfile.vfxTheme === 'gear5_nika_toon_haki' || comboProfile.vfxTheme === 'zoro_koh_hellfire_haki' || comboProfile.vfxTheme === 'kaido_hybrid_haki')) {
      this.activeAttack.hakiLightning = true;
    }

    if ((this.spec.id as string) === 'loki_elbaf') {
      const lokiHScale = THREE.MathUtils.clamp(this.getRenderedWorldHeight() / 3.2, 1.25, 2.25);
      const isLokiFinisher =
        isTwinFinisher ||
        moveId === 'advancing_breaker' ||
        moveId === 'haki_charged_unblockable';
      strikeOrigin.set(
        this.position.x + _fwd.x * (1.25 * lokiHScale),
        this.position.y + 1.52 * lokiHScale,
        this.position.z + _fwd.z * (1.25 * lokiHScale)
      );
      if (this.formIndex <= 1) {
        this.vfx.spawnLokiRagnirCleaveArc(strikeOrigin, this.facingYaw, strikeSide, {
          formIndex: this.formIndex,
          isHeavy: isHeavyCombo,
          isFinisher: isLokiFinisher,
          scale: lokiHScale,
          motionStyle,
        });
      } else {
        this.vfx.spawnNidhoggrClawRend(strikeOrigin, this.facingYaw, strikeSide, {
          formIndex: this.formIndex,
          isHeavy: isHeavyCombo,
          isFinisher: isLokiFinisher,
          scale: lokiHScale,
          motionStyle,
        });
      }
    } else {
      const isBasicKicker = HERO_STROKES[this.spec.id][0] === 'kick';
      if (isBasicKicker) {
        const kickOrigin = _tmpOrigin.set(
          strikeOrigin.x,
          this.position.y + 0.85,
          strikeOrigin.z
        );
        const kickRoll =
          motionStyle === 'combo_uppercut' || motionStyle === 'combo_apex_smash'
            ? sideSign * 1.18
            : motionStyle === 'combo_sweep_low'
              ? sideSign * 0.12
              : sideSign * 0.38;
        this.vfx.spawnComboPunchArc(
          kickOrigin,
          this.facingYaw,
          strikeSide,
          accent,
          isHeavyCombo,
          motionStyle
        );
        this.vfx.spawnSlashArc3D(
          kickOrigin,
          this.facingYaw,
          accent,
          isHeavyCombo ? 1.46 : 1.18,
          kickRoll
        );
      } else {
        this.vfx.spawnComboPunchArc(
          strikeOrigin,
          this.facingYaw,
          strikeSide,
          accent,
          isHeavyCombo,
          motionStyle
        );
      }
    }

    // Extended Buyable Combo VFX (J×5, J×6, J+J+U, J+J+J+I, J+L+U)
    if (moveId === 'light_5_flurry') {
      this.vfx.spawnDragonSlashVortex(this.position, this.facingYaw, 0x38bdf8, accent);
      this.cb.onLogInput?.(this.slot, 'J×5', '5-Hit Storm Flurry');
    } else if (moveId === 'light_6_apex') {
      this.vfx.spawnGalaxyImpactDome(opponentPos, 0xf59e0b, accent);
      this.cb.onGroundImpact?.(opponentPos, 4.6, 0xf59e0b);
      this.cb.onCameraTrauma(0.55);
      this.cb.onLogInput?.(this.slot, 'J×6', '6-Hit Apex Crusher');
    } else if (moveId === 'combo_jju_burst') {
      this.vfx.spawnFireExplosion(opponentPos, 0xfb7185, 1.35);
      this.vfx.spawnEnergyPillar(this.position, 0xf97316, 2.0, 14, 0.42);
      this.vfx.spawnHakiLightningBurst(opponentPos, 9, 0xfb7185);
      this.cb.onCameraTrauma(0.48);
      this.cb.onLogInput?.(this.slot, 'J+J+U', 'Blazing Cancel Burst');
    } else if (moveId === 'combo_jjji_storm') {
      this.vfx.spawnConquerorSkySplit(this.position, opponentPos, 0xa855f7);
      this.vfx.spawnLightningCage(opponentPos, 0xa855f7);
      this.cb.onCameraTrauma(0.62);
      this.cb.onLogInput?.(this.slot, 'J+J+J+I', 'Conqueror Storm Cancel');
    } else if (moveId === 'combo_jlu_meteor') {
      this.vfx.spawnMeteorVolcanoRain(opponentPos, 0xf97316, 0xdc2626);
      this.cb.onGroundImpact?.(opponentPos, 4.8, 0xf97316);
      this.cb.onCameraTrauma(0.58);
      this.cb.onLogInput?.(this.slot, 'J+L+U', 'Aerial Meteor Cancel');
    }

    this.sound.playSwing(isHeavyCombo);
    if(this.rig.root.visible && (this.slot===1 || !this.isMobaHero)){
      this.sound.playAttackGrunt(this.spec.id,isHeavyCombo,this.slot===1);
    }
    if ((this.spec.id as string) === 'loki_elbaf') {
      if (isHeavyCombo) {
        this.sound.playHakiClash();
      } else if (this.formIndex >= 2) {
        this.sound.playFireWhoosh();
      } else {
        this.sound.playSwordSlash();
      }
    } else if (this.isSwordFighter()) {
      this.sound.playSwordSlash();
      this.vfx.spawnSlashArc3D(
        strikeOrigin,
        this.facingYaw,
        accent,
        isHeavyCombo ? 1.48 : 1.22,
        sideSign * 0.42
      );
    } else if (
      (this.isSanjiFighter() ||
        (this.spec.id as string) === 'akainu_magma' ||
        (this.spec.id as string) === 'ace_flame') &&
      (this.formIndex >= 1 || isHeavyCombo || (this.spec.id as string) === 'ace_flame')
    ) {
      this.sound.playFireWhoosh();
      this.vfx.spawnSlashArc3D(
        strikeOrigin,
        this.facingYaw,
        accent,
        1.24,
        sideSign * -0.45
      );
    }
    if (isHeavyCombo) {
      this.vfx.spawnSonicCone(strikeOrigin, this.facingYaw, accent, 1.32, 17);
      if (this.spec.id === 'jinbe_tide') {
        this.vfx.spawnWaterSplash(opponentPos);
      }
    }
    this.spawnFormSyncedStrikeVfx(strikeOrigin, sideSign, isHeavyCombo, isComboCancel, comboProfile);

    const keyLabel =
      moveId === 'haki_charged_unblockable'
        ? 'HOLD L'
        : moveId === 'advancing_breaker'
          ? 'W + L'
          : moveId === 'rising_counter_sweep'
            ? 'S + L'
            : nextBtn ?? 'ATK';
    this.cb.onLogInput?.(this.slot, keyLabel, this.lastMoveLabel);
    return true;
  }

  private resolveComboMoveChoreography(moveId: ComboMoveId): {
    motionStyle: SkillMotionStyle;
    strikeSide: 1 | -1 | 0;
  } {
    return resolveComboMoveChoreography(moveId, {
      fighterId: this.spec.id as string,
      isSword: this.isSwordFighter(),
      isKicker: HERO_STROKES[this.spec.id][0] === 'kick',
      isLuffy: this.isLuffyFighter(),
    });
  }

  private executeExtendedComboSpec(
    ext: InternalExtendedComboSpec,
    moveKey: string,
    opponentPos: THREE.Vector3,
    speedBoost: number
  ): boolean {
    const techSpec = getComboTechById(ext.techId);
    const accentCss = techSpec?.accentHex ?? ext.defaultAccentCss;
    const accentNum = parseInt(accentCss.replace('#', ''), 16) || this.getFormAccentHex();
    const totalDamage = techSpec ? Math.max(ext.baseDamage, techSpec.bonusDamage) : ext.baseDamage;
    const rawCatalogHits = (techSpec as { hits?: number } | undefined)?.hits;
    const hits = Math.max(1, rawCatalogHits ?? ext.hits);

    this.comboChain = [];
    this.comboResetTimer = 0.65;
    this.dashGuardJChainTimer = 0;
    this.jkiFeintWindowTimer = 0;
    this.jjloLauncherWindowTimer = 0;
    this.uiSkillChainWindowTimer = 0;

    this.getForwardVector(_fwd);
    this.velocity.x = _fwd.x * ext.fwdSpeed;
    this.velocity.z = _fwd.z * ext.fwdSpeed;
    if (ext.jumpVelY !== undefined) {
      this.velocity.y = ext.jumpVelY;
    }

    this.state = 'skill';
    this.lastMoveLabel = techSpec?.name ?? ext.label;

    const isLoki = (this.spec.id as string) === 'loki_elbaf';
    const isKicker = HERO_STROKES[this.spec.id][0] === 'kick';
    const isSword = this.isSwordFighter();
    const motionStyle: SkillMotionStyle =
      ext.techId === 'combo_7_gatling'
        ? isKicker
          ? 'flurry_kick'
          : this.isLuffyFighter()
            ? 'gatling_storm'
            : 'combo_flurry_barrage'
        : ext.techId === 'combo_jji'
          ? 'combo_lunge_pierce'
          : ext.techId === 'combo_wjju'
            ? isKicker
              ? 'vertical_split_kick'
              : 'combo_uppercut'
            : ext.techId === 'combo_sjji'
              ? isKicker
                ? 'handstand_spin'
                : 'combo_sweep_low'
              : ext.techId === 'combo_jki'
                ? this.isLuffyFighter()
                  ? 'twin_bazooka'
                  : isSword
                    ? 'sword_iaido'
                    : 'combo_apex_smash'
                : isLoki && ext.techId === 'combo_jjju'
                  ? 'combo_flurry_barrage'
                  : ext.motionStyle;
    const strikeSide = resolveDefaultStrikeSideForStyle(motionStyle);

    const extProfile = this.getFormSyncProfile();
    const extLuffyMode = extProfile.luffyFormMode ?? 'base';
    const rawDistToOpp = this.position.distanceTo(opponentPos);
    const isSnakemanExtRange = this.isLuffyFighter() && extLuffyMode === 'snakeman';

    this.activeAttack = {
      label: this.lastMoveLabel,
      isSkill: true,
      isUltimate: false,
      extendedComboId: moveKey,
      motionStyle,
      blinkExecuted: false,
      diveExecuted: false,
      lastSkyRingTime: 0,
      damage: hits > 1 ? Math.max(10, Math.round(totalDamage / hits)) : totalDamage,
      range: isSnakemanExtRange
        ? Math.max(ext.range + 0.8, Math.min(24.0, rawDistToOpp + 2.0))
        : ext.range + (this.isLuffyFighter() ? 0.8 : 0.4),
      knockback: ext.knockback,
      launchY: ext.launchY,
      guardDamage: ext.guardDamage,
      hakiGain: ext.hakiGain,
      unblockable: Boolean(ext.unblockable),
      guardBreak: Boolean(ext.guardBreak),
      superArmor: Boolean(ext.superArmor),
      burn: Boolean(ext.burn) || (this.isSanjiFighter() && this.formIndex >= 1),
      hakiLightning:
        !this.isPreTimeskipLuffy() &&
        (Boolean(ext.hakiLightning) || this.isKaidoHybridActive() || this.formIndex >= 2),
      groundSlam: Boolean(ext.groundSlam),
      groundSlamTriggered: false,
      hitstopKey: ext.hitstopKey,
      startupSec: ext.startupSec * speedBoost,
      activeSec: ext.activeSec,
      recoverySec: ext.recoverySec * speedBoost,
      elapsed: 0,
      hitsRemaining: hits,
      hitInterval: hits > 1 ? Math.max(0.04, (ext.activeSec * 0.88) / hits) : 0.12,
      nextHitTime: 0,
      didHitEnemy: false,
      projectileFired: false,
      reflectsProjectiles: false,
      limbStretch: 'none',
      strikeSide,
      strikeApexVfxFired: false,
      totalHits: hits,
      multiHitVfxTickIndex: 0,
      isGatlingStorm: ext.techId === 'combo_7_gatling',
      gatlingHitIndex: 0,
      gatlingTotalHits: hits,
      disableComboProration: ext.techId === 'combo_7_gatling',
    };

    const extTotalDur =
      this.activeAttack.startupSec +
      this.activeAttack.activeSec +
      this.activeAttack.recoverySec;
    this.customUniversal?.playClip(
      ext.hitstopKey === 'ultimate' ? 'ultimate' : 'skill',
      {
        durationSec: extTotalDur,
        comboStep: this.comboStrikeParity,
        retrigger: true,
        motionStyle: this.activeAttack.motionStyle,
        strikeSide: this.activeAttack.strikeSide,
      }
    );

    // Luffy elastic limb choreography for every extended combo!
    if (this.elasticLimbs) {
      const luffyTier = this.getLuffyVisualFormTier();
      const luffyMode = extLuffyMode;
      const renderedHeight = this.getRenderedWorldHeight();
      if (ext.techId === 'combo_7_gatling') {
        this.startLuffyGatlingStorm({
          durationSec: ext.activeSec,
          reach:
            luffyMode === 'snakeman'
              ? Math.max(14.0, Math.min(24.0, rawDistToOpp + 2.0))
              : luffyMode === 'boundman'
                ? 12.2
                : luffyMode === 'gear3'
                  ? 12.5
                  : 9.4,
          formTier: luffyMode === 'snakeman' || luffyMode === 'boundman' ? 3 : luffyTier,
          isAwakened: luffyMode === 'gear2',
          formMode: luffyMode,
          fistScaleMultiplier:
            luffyMode === 'boundman' ? 2.85 : luffyMode === 'gear3' ? 4.4 : 1.0,
          pattern: luffyMode === 'snakeman' ? 'mamba_zigzag' : 'forward',
          targetDistance:
            luffyMode === 'snakeman'
              ? THREE.MathUtils.clamp(rawDistToOpp, 3.5, 23.5)
              : Math.min(10, Math.max(3.5, rawDistToOpp)),
          hakiCoated:
            luffyMode === 'snakeman' || luffyMode === 'boundman'
              ? true
              : luffyMode === 'gear5'
                ? false
                : !this.isPreTimeskipLuffy(),
        });
      } else if (ext.techId !== 'combo_kju' && ext.techId !== 'combo_jjlo') {
        const isSnakemanExtArm =
          luffyMode === 'snakeman' &&
          ext.techId !== 'combo_sjji' &&
          ext.techId !== 'combo_wjju';
        const snakemanBends =
          luffyMode === 'snakeman'
            ? rawDistToOpp > 15
              ? 4
              : rawDistToOpp > 8.5
                ? 3
                : 2
            : 0;
        if (luffyMode === 'boundman') {
          this.squashX = 1.18;
          this.squashY = 0.86;
        }
        this.triggerLuffyElasticStretch(
          {
            limb:
              ext.techId === 'combo_sjji' || ext.techId === 'combo_wjju'
                ? 'rightLeg'
                : 'bothArms',
            reach:
              luffyMode === 'snakeman'
                ? THREE.MathUtils.clamp(rawDistToOpp + 0.5, 5.5, 23.5)
                : luffyMode === 'gear3'
                  ? Math.min(12.0, Math.max(10.2, ext.range))
                  : Math.min(9.6, ext.range),
            startupSec: this.activeAttack.startupSec,
            activeSec: ext.activeSec,
            recoverySec: this.activeAttack.recoverySec,
            formMode: luffyMode,
            renderedHeight,
            giantScale:
              luffyMode === 'boundman'
                ? ext.hitstopKey === 'ultimate'
                  ? 4.1
                  : 3.75
                : luffyMode === 'gear3'
                  ? 9.4
                  : 1.75,
            hakiCoated:
              luffyMode === 'boundman' || luffyMode === 'snakeman'
                ? true
                : luffyMode === 'gear5'
                  ? false
                  : !this.isPreTimeskipLuffy(),
            flaming: luffyMode === 'gear2' || (Boolean(ext.burn) && luffyMode === 'base'),
            flameHex: luffyMode === 'gear2' ? 0xff6b8b : extProfile.trailPrimaryHex,
            boundmanCompress: luffyMode === 'boundman',
            snakemanBends,
            onAirPopBend: snakemanBends > 0 ? this.handleSnakemanAirPopBend : undefined,
            spin360: isSnakemanExtArm
              ? false
              : ext.techId === 'combo_jjju' || ext.techId === 'combo_sjji',
            rearPullBazooka: ext.techId === 'combo_jki' || ext.techId === 'combo_ui_chain',
          },
          luffyTier
        );
      }
      this.sound.playRubberSnap();
    }

    const origin = _tmpOrigin.copy(this.position).setY(this.position.y + 1.75);
    this.spawnFormSyncedStrikeVfx(
      origin,
      strikeSide === -1 ? -1 : 1,
      true,
      true,
      extProfile
    );
    if (isLoki) {
      const lokiHScale = THREE.MathUtils.clamp(this.getRenderedWorldHeight() / 3.2, 1.3, 2.25);
      if (this.formIndex <= 1) {
        this.vfx.spawnLokiRagnirCleaveArc(origin, this.facingYaw, strikeSide, {
          formIndex: this.formIndex,
          isHeavy: true,
          isFinisher: ext.hitstopKey === 'ultimate',
          scale: lokiHScale,
          motionStyle,
        });
      } else {
        this.vfx.spawnNidhoggrClawRend(origin, this.facingYaw, strikeSide, {
          formIndex: this.formIndex,
          isHeavy: true,
          isFinisher: ext.hitstopKey === 'ultimate',
          scale: lokiHScale,
          motionStyle,
        });
      }
    } else {
      this.vfx.spawnComboPunchArc(origin, this.facingYaw, strikeSide, accentNum, true, motionStyle);
    }
    switch (ext.techId) {
      case 'combo_7_gatling':
        this.vfx.spawnDeluxeSkillBurst(this.position, this.facingYaw, accentNum, 0xfef08a, 3);
        this.vfx.spawnSonicCone(origin, this.facingYaw, accentNum, 1.9, 22);
        this.sound.playFinisherBoom();
        this.cb.onCameraTrauma(0.62);
        break;
      case 'combo_jji':
        this.vfx.spawnShiganCrimsonBlitz(this.position, opponentPos, this.facingYaw, accentNum, 0xfef08a);
        this.vfx.spawnLightningCage(opponentPos, accentNum);
        this.sound.playHakiClash();
        this.cb.onCameraTrauma(0.54);
        break;
      case 'combo_jjju':
        this.vfx.spawnDragonSlashVortex(this.position, this.facingYaw, accentNum, 0xfef08a);
        this.sound.playSwordSlash();
        this.cb.onCameraTrauma(0.52);
        break;
      case 'combo_wjju':
        this.vfx.spawnSkyWalkRings(this.position, accentNum);
        this.vfx.spawnEnergyPillar(opponentPos, accentNum, 2.1, 16, 0.5);
        this.sound.playFireWhoosh();
        this.cb.onCameraTrauma(0.5);
        break;
      case 'combo_sjji':
        this.vfx.spawnShockwave(this.position, accentNum, 0.9, 8.2, 0.4);
        this.vfx.spawnCrossSlashScar(opponentPos, this.facingYaw, accentNum, 1.85);
        this.cb.onGroundImpact?.(this.position, 4.2, accentNum);
        this.sound.playPunchHeavy();
        this.cb.onCameraTrauma(0.52);
        break;
      case 'combo_kju':
        this.vfx.spawnSoruVanishBurst(this.position, accentNum);
        this.sound.playTeleportBlink();
        this.cb.onCameraTrauma(0.48);
        break;
      case 'combo_jki':
        this.vfx.spawnGalaxyImpactDome(opponentPos, accentNum, 0xef4444);
        this.cb.onGroundImpact?.(opponentPos, 5.0, accentNum);
        this.sound.playHakiClash();
        this.cb.onCameraTrauma(0.66);
        this.cb.onImpactFrame('bw', 55);
        break;
      case 'combo_ui_chain':
        this.vfx.spawnConquerorSkySplit(this.position, opponentPos, accentNum);
        this.sound.playTransformBurst(2);
        this.cb.onCameraTrauma(0.68);
        break;
      case 'combo_jjlo':
      default:
        this.vfx.spawnSkyWalkRings(this.position, accentNum);
        this.vfx.spawnGalaxyImpactDome(opponentPos, accentNum, 0xdc2626);
        this.vfx.spawnConquerorSkySplit(this.position, opponentPos, 0xdc2626);
        this.sound.playTransformBurst(3);
        this.cb.onCameraTrauma(0.8);
        this.cb.onImpactFrame('invert', 65);
        break;
    }

    this.cb.onFloatingText(
      this.position,
      `${(techSpec?.name ?? ext.label).toUpperCase()}!`,
      accentCss,
      1.2
    );
    this.cb.onLogInput?.(this.slot, ext.inputBadge, this.lastMoveLabel);
    return true;
  }

  // Players without a full rage bar can still perform a short version of the form's move.
  // Only the native cast gets projectiles, buffs, guard break and the full damage budget.
  private startEnergyLink(beat: SkillBeat, skill: SkillSpec, target: THREE.Vector3): boolean {
    if (this.skillEnergy < ENERGY_LINK_COST) {
      this.emitThrottledStatusText('THIẾU NĂNG LƯỢNG', '#38bdf8', 0.86, 1000, 'no_energy');
      return false;
    }
    const id = `link_${beat.slot}` as const;
    const link = ENERGY_LINKS[id];
    const [style] = HERO_STROKES[this.spec.id];
    const edge = strikeColor(this.spec.id, this.getFormSyncProfile());
    const motion = classifySkillMotionStyle(this.spec.id, this.formIndex, this.subMode, beat.slot,
      undefined, skill, this.currentForm.id);
    const stance = Number(HERO_CHAINS[this.spec.id][2][(beat.key === 'Q' ? 0 : 3) + beat.stage - 1]) - 1;
    const motionStyle = motion === 'standard' || motion === 'sky_meteor_drop' || motion === 'soru_blink'
      ? CHAIN_MOTIONS[style][stance] : motion;
    this.skillEnergy -= ENERGY_LINK_COST;
    this.cooldowns[beat.slot] = link.cd;
    this.comboChain = [];
    this.state = 'skill';
    this.lastMoveLabel = skill.name;
    const channel = breathSlot(this.spec.id, this.formIndex, beat.slot);
    const shape = channel && breathShape(channel, this.isMobaHero);
    const rain = skill.type === 'black_mamba_sky_rain';
    const aim = this.beginAim(target, rain ? SKY_RAIN.range : shape?.length ?? mobaAttackReach(link.range), false, rain);
    const rainCenter = rain ? this.rainPoint(aim) : undefined;
    this.faceTarget(aim);
    const breath = shape && { ...shape, yaw: this.aimDirector ? this.castAimYaw : this.facingYaw };
    this.getForwardVector(_fwd);
    const drive = rain ? 0 : style === 'shot' ? 2 : beat.direction === 'S' ? 3 : 8 + beat.taps * 2;
    this.velocity.x = _fwd.x * drive;
    this.velocity.z = _fwd.z * drive;
    const finisher = beat.stage === 3;
    const startupSec = rain ? SKY_RAIN.startup : HERO_CHAINS[this.spec.id][3] / 1000 + (beat.key === 'E' ? 0.055 : 0.015);
    const activeSec = rain ? SKY_RAIN.duration : beat.key === 'E' ? 0.23 : 0.18;
    const recoverySec = finisher ? 0.26 : 0.16;
    const strikeSide = resolveDefaultStrikeSideForStyle(motionStyle);
    const contact = rain || breath ? undefined : { pending: false, waited: 0 };
    this.activeAttack = {
      contact, label: skill.name, skillSlot: beat.slot, skillBeat: beat, energyLinkId: id,
      remoteImpactPos: rainCenter, skillSpec: rain ? skill : undefined,
      breath, drawn: this.drawMove(beat.slot, rainCenter ?? aim, startupSec, activeSec, 1, undefined, false,
        shape?.length ?? mobaAttackReach(link.range), breath, rain ? skyRainRadius(this.isMobaHero) : undefined, shape || rain ? undefined : { fan: this.strikeReach(link.range), lane: this.strikeReach(link.range) }, contact),
      isSkill: true, isUltimate: false, motionStyle, strikeSide,
      damage: rain ? Math.round(link.damage / SKY_RAIN.waves) : link.damage,
      range: rain ? SKY_RAIN.radius : shape?.range ?? link.range, knockback: rain ? .65 : finisher ? 22 : 5,
      launchY: finisher ? 6 : 0.5, guardDamage: finisher ? 32 : 14, hakiGain: 6,
      guardBreak: false, unblockable: false, superArmor: false, burn: false, hakiLightning: false,
      groundSlam: false, groundSlamTriggered: true, hitstopKey: finisher ? 'skill' : 'light',
      startupSec, activeSec, recoverySec, elapsed: 0, hitsRemaining: rain ? SKY_RAIN.waves : 1,
      totalHits: rain ? SKY_RAIN.waves : 1, isGatlingStorm: rain, disableComboProration: rain,
      hitInterval: rain ? activeSec / SKY_RAIN.waves : 0.12, nextHitTime: startupSec, didHitEnemy: false, projectileFired: true,
      blinkExecuted: true, diveExecuted: true, reflectsProjectiles: false, limbStretch: 'none',
    };
    if (rainCenter) this.startRain(rainCenter);
    else if (this.elasticLimbs) {
      this.playElasticBeat(this.activeAttack,{left:beat.stage,right:beat.key==='Q'?beat.stage:beat.stage+3,key:beat.label},0,this.aimDirector?this.castAimPos:target);
    }
    this.customUniversal?.playClip('skill', {
      durationSec: startupSec + activeSec + recoverySec,
      comboStep: beat.stage - 1, retrigger: true,
      motionStyle: this.activeAttack.motionStyle,
      strikeSide: this.activeAttack.strikeSide,
    });
    this.sound.playHeroSkillCast(resolveHeroAudioArchetype(this.spec.id, motionStyle), 'ex', this.spec.id);
    this.cb.onFloatingText(this.position, skill.name, '#' + edge.toString(16).padStart(6, '0'), 0.94,
      beat.label + (getAppLanguage() === 'en' ? ' · Quick' : ' · Đánh nhanh'));
    this.cb.onLogInput?.(this.slot, beat.label, skill.name);
    // Low on rage or not: the key still moves the hero and arms what it always arms.
    this.beginKitMove(beat.slot, this.aimDirector ? this.castAimPos : target, this.armFollowUp(beat.slot, 'cast'));
    return true;
  }

  public silenceSec = 0;
  public rootSec = 0;

  public startBotUltimate(enemy:THREE.Vector3):boolean {
    const spec=ultimateSpec(this.spec.id,this.formIndex,this.subMode==='snakeman');
    const q=botUltimatePoint(spec,this.position,enemy);
    const cast=aimUltimate(spec,this.position,q,getActiveArenaRadius()-1.2,false);
    return !!cast && this.castUltimate(cast,false,true);
  }
  /** The first press of an R where no server plays along: the cast itself or drawing it back, and what the button does next. */
  public castUltimate(cast:UltimateCast,free:boolean,enemy=false):boolean {
    const snake=this.subMode==='snakeman',plan=ultimatePlan(this.spec.id,this.formIndex,snake);
    cast.share=plan.first;
    if(!(plan.kind==='charge'?this.holdUltimate(cast,free,0,false,0,enemy):this.startAimedUltimate(cast,free,0,false,0,enemy)))return false;
    if(this.serverStep===undefined)this.step=openStep(this.spec.id,this.formIndex,snake,cast,this.passiveMs);
    return true;
  }

  public get flowerReach(){
    const atk=this.activeAttack;
    return atk && !atk.isSkill && !atk.isUltimate && !atk.mouseRoute ? dropReach(this.passiveStatus?.drops):0;
  }
  public flowerBonus(enemy:Fighter){
    return this.serverPassive===undefined && this.flowerReach ? dropDamage(this.passive.drops,enemy.maxHp):0;
  }
  public showDropStrike(target:THREE.Vector3){
    if(!this.flowerReach)return;
    const blade=this.spec.id==='brook_soul';
    const color=blade?0xa48bff:0xff78b5;
    const pos=target.clone();
    pos.y+=1.2;
    this.vfx.spawnDirectionalSparks(pos,12,color,1.4);
    if(blade)this.vfx.spawnSlashArc3D(pos,this.facingYaw,color,1.9,-.85);
    else{
      for(let i=0;i<6;i++){
        const angle=Math.PI*i/3;
        this.vfx.spawnShockwave(new THREE.Vector3(pos.x+Math.cos(angle)*.9,pos.y,pos.z+Math.sin(angle)*.9),color,.12,.78,.28);
      }
    }
  }
  public onFlowerHit(enemy:Fighter){
    this.showDropStrike(enemy.position);
    if(this.serverPassive!==undefined || this.isMobaHero)return;
    if(this.flowerReach)spendDrop(this.passive);
    if(this.spec.id==='robin_bloom' && this.activeAttack?.skillSlot==='U_neutral' &&
       !this.passive.drops && this.passiveMs>=this.passive.dropsReadyAt){
      this.passive.drops=createDrops(this.spec.id,undefined,this.position,enemy.position,getActiveArenaRadius()-1,false);
      this.passive.dropsReadyAt=this.passiveMs+3000;
    }
  }
  public spawnUltimateDrops(cast:UltimateCast,victim:THREE.Vector3){
    if(this.spec.id==='brook_soul' && !this.isMobaHero && this.serverPassive===undefined)
      this.passive.drops=createDrops(this.spec.id,cast,this.position,victim,getActiveArenaRadius()-1,false);
  }

  public hasUltimateCharge(spec:UltimateSpec):boolean {
    if(!spec.requiredPassiveStacks) return true;
    if(this.serverPassive===undefined)
      return canActivatePassive(this.spec.id,this.passive,this.passiveMs);
    const status=this.serverPassive;
    return !!status && status.stacks>=spec.requiredPassiveStacks && status.remaining>0 && status.cooldown===0;
  }

  private payUltimate(cast:UltimateCast,free:boolean):boolean {
    if (this.silenceSec>0 || (this.rootSec>0 && cast.spec.motion!=='cast') ||
        (!this.canAct() && !this.canHitCancel())) return false;
    const cost=getSkillRageCost('O_ult',this.activeSkills.O_ult!);
    const rage=this.isMobaHero?getMobaSkillRageCost('O_ult',cost):cost;
    if (!free && (this.cooldowns.O_ult>0 || this.rage<rage || !this.hasUltimateCharge(cast.spec))) return false;
    if (!free) this.rage-=rage;
    const haste=this.isMobaHero?this.riftHaste:this.effectiveCombatStats.cooldownHastePct;
    this.cooldowns.O_ult=free ? .22 : ultimateCooldownSeconds(cast.spec,this.serverPassive===undefined || this.isMobaHero ? haste : 0);
    return true;
  }

  public startAimedUltimate(cast:UltimateCast, free:boolean, ground=0, visualOnly=false, elapsed=0, enemy=false, driveMotion=!this.isMobaHero):boolean {
    const skill=this.activeSkills.O_ult;
    if (!skill || this.hp<=0 || this.state==='ko') return false;
    if (this.holding) {
      // Let go of a held R: it was paid for when it was drawn back.
      this.activeAttack=null;
      this.state='idle';
    } else if (!visualOnly && !this.payUltimate(cast,free)) return false;
    const {spec,origin,target}=cast;
    const yaw=Math.atan2(target.x-origin.x,target.z-origin.z);
    this.castAimOrigin.set(origin.x,0,origin.z);
    this.castAimPos.set(target.x,ground,target.z);
    this.facingYaw=this.castAimYaw=yaw;
    this.yawDampState.yaw=yaw;
    this.velocity.set(0,0,0);
    // Run the same authored animation, sound, form effects and elastic rig as
    // the original ultimate. Resource and hit resolution belong to the aimed cast.
    this.stateTimer=0;
    this.comboChain=[];
    this.elasticLimbs?.cancelAll();
    this.ultGround=ground;
    this.ultLate=elapsed;
    if (!this.startSkill('O_ult',this.castAimPos,true,true,undefined,cast)) return false;
    // A cancel into R can skip the idle tick that normally clears the recovery watchdog.
    this.lockedStateElapsedSec=0;
    const atk=this.activeAttack!;
    if(!visualOnly && !this.isMobaHero && this.serverPassive===undefined)
      activatePassive(this.spec.id,this.passive,this.passiveMs,spec);
    if(this.spec.id==='kaido' && spec.motion==='flight')atk.strikeSide=1;
    atk.targeted={cast,ground,pulse:-1,damageBeat:-1,controlled:new Set(),impacted:false,driveMotion,victims:new Set(),beamSpawned:false,enemy};
    this.lastUltimate=cast;
    atk.elapsed=elapsed;
    atk.damage=skill.damage;
    atk.range=spec.range;
    atk.hitsRemaining=this.isMobaHero || visualOnly?0:1;
    atk.nextHitTime=spec.windup;
    atk.hitstopKey='ultimate';
    atk.knockback=spec.cc.kind==='knockback'?(spec.cc.distanceM??6)*5:0;
    atk.launchY=spec.cc.kind==='airborne'?13:0;
    atk.unblockable=atk.guardBreak=atk.superArmor=true;
    atk.projectileFired=atk.groundSlamTriggered=true;
    atk.snakemanHoming=false;
    atk.remoteImpactPos=this.castAimPos.clone();
    this.facingYaw=this.castAimYaw=yaw;
    this.velocity.x=this.velocity.z=0;
    if (atk.isGatlingStorm || this.spec.id==='loki_elbaf') this.velocity.y=0;
    // Late snapshots must advance the rig clock too, otherwise the hands lag behind the hit.
    if (elapsed>0 && this.elasticLimbs) {
      for (let t=0;t<elapsed;t+=1/60) this.elasticLimbs.update(Math.min(1/60,elapsed-t),t);
    }
    if((cast.stage??0)>=UNION_STAGE)return true;
    this.vfx.ultimateWarnings.show(cast,enemy?0xff315b:0x29dfff,elapsed,ground);
    this.cb.onTriggerUltimateCinematic?.(this.slot,skill.name.toUpperCase(),
      this.currentForm.name,'#'+this.getFormAccentHex().toString(16).padStart(6,'0'),true);
    if (!visualOnly) this.cb.onLogInput?.(this.slot,'R',skill.name);
    return true;
  }

  private aimedAttack(cast:UltimateCast,label:string,motionStyle:SkillMotionStyle,ground:number,visualOnly:boolean,driveMotion:boolean,
    enemy:boolean):ActiveAttackData {
    const {spec,target}=cast;
    return {
      label,skillSlot:'O_ult',isSkill:true,isUltimate:true,motionStyle,strikeSide:resolveDefaultStrikeSideForStyle(motionStyle),
      damage:this.activeSkills.O_ult?.damage??0,range:spec.range,knockback:spec.cc.kind==='knockback'?(spec.cc.distanceM??6)*5:0,
      launchY:spec.cc.kind==='airborne'?13:0,guardDamage:60,hakiGain:0,guardBreak:true,unblockable:true,superArmor:true,burn:false,
      hakiLightning:false,groundSlam:false,groundSlamTriggered:true,hitstopKey:'ultimate',
      startupSec:spec.windup,activeSec:.14,recoverySec:.24,elapsed:0,
      hitsRemaining:this.isMobaHero || visualOnly?0:1,totalHits:1,hitInterval:.12,nextHitTime:spec.windup,didHitEnemy:false,
      projectileFired:true,blinkExecuted:true,diveExecuted:true,reflectsProjectiles:false,limbStretch:'none',
      remoteImpactPos:new THREE.Vector3(target.x,ground,target.z),
      targeted:{cast,ground,pulse:-1,damageBeat:-1,controlled:new Set(),impacted:false,driveMotion,victims:new Set(),beamSpawned:true,enemy},
    };
  }
  private takeUpAim(cast:UltimateCast,ground:number,at:{x:number;z:number}){
    const dx=at.x-this.position.x,dz=at.z-this.position.z;
    this.castAimOrigin.set(cast.origin.x,0,cast.origin.z);
    this.castAimPos.set(cast.target.x,ground,cast.target.z);
    this.facingYaw=this.castAimYaw=this.yawDampState.yaw=Math.hypot(dx,dz)>.6?Math.atan2(dx,dz):this.facingYaw;
    this.velocity.set(0,0,0);
    this.stateTimer=this.lockedStateElapsedSec=this.gesture=0;
    this.comboChain=[];
    this.elasticLimbs?.cancelAll();
    this.rig.setLimbStretch('none',1);
  }

  /** The R is drawn back and grows until it is let go (`startAimedUltimate` with the charged cast). */
  public holdUltimate(cast:UltimateCast,free:boolean,ground=0,visualOnly=false,heldMs=0,enemy=false):boolean {
    const skill=this.activeSkills.O_ult;
    if(!skill || this.hp<=0 || this.state==='ko' || (!visualOnly && !this.payUltimate(cast,free)))return false;
    const style=classifySkillMotionStyle(this.spec.id,this.formIndex,this.subMode,'O_ult',undefined,skill,this.currentForm.id);
    this.takeUpAim(cast,ground,cast.target);
    this.state='ultimate';
    this.lastMoveLabel=skill.name;
    this.lastUltimate=cast;
    const atk=this.activeAttack=this.aimedAttack(cast,skill.name,style==='standard'?'giant_leg_axe':style,ground,visualOnly,false,enemy);
    atk.targeted!.heldMs=heldMs;
    this.customUniversal?.playClip('skill',{durationSec:1.6,motionStyle:atk.motionStyle,strikeSide:atk.strikeSide,retrigger:true});
    this.sound.playUltimateCharge();
    this.vfx.ultimateWarnings.hold(cast,enemy?0xff315b:0x29dfff,ground);
    return true;
  }

  /** A further press of the R: a strike of its own with a short wind-up. */
  public startStepCast(cast:UltimateCast,plan:StepPlan,ground=0,visualOnly=false,elapsed=0,enemy=false,driveMotion=!this.isMobaHero):boolean {
    if(this.hp<=0 || this.state==='ko')return false;
    const {spec}=cast,draw=stepDrawing(this.spec.id,this.formIndex,this.subMode==='snakeman',cast.stage??2);
    const motionStyle=stepMotion(draw,plan.kind,spec.motion);
    const label=stepName(plan,getAppLanguage()==='en');
    // A weapon called back is caught: the hero looks where it comes from.
    this.takeUpAim(cast,ground,plan.kind==='recall' && !plan.self?cast.origin:cast.target);
    this.state='skill';
    this.lastMoveLabel=label;
    const atk=this.activeAttack=this.aimedAttack(cast,label,motionStyle,ground,visualOnly,driveMotion && spec.motion!=='cast',enemy);
    atk.targeted!.plan=plan;
    atk.elapsed=elapsed;
    atk.drawn=this.drawUltimate(cast,ground,elapsed,plan);
    this.stretchInto(cast,plan);
    this.customUniversal?.playClip('skill',{durationSec:spec.windup+.38,comboStep:(cast.stage??2)-2,motionStyle:motionStyle,strikeSide:atk.strikeSide,retrigger:true});
    this.sound.playHeroSkillCast(resolveHeroAudioArchetype(this.spec.id,motionStyle),'ex',this.spec.id);
    if(spec.motion!=='cast')this.sound.playDash();
    this.vfx.ultimateWarnings.show(cast,enemy?0xff315b:0x29dfff,elapsed,ground);
    if(plan.kind==='decoy' && this.rig.root.visible)this.vfx.stepArt.double(cast,this.stepHero(ground,enemy,false));
    // A stance only strikes when it has stopped a blow: that is worth telling both sides.
    if(plan.kind==='guard')this.cb.onFloatingText(this.position,getAppLanguage()==='en'?'PARRIED!':'ĐỠ ĐÒN!','#ffd86b',1.34);
    else if(!visualOnly || !enemy)this.cb.onFloatingText(this.position,label,'#'+this.getFormAccentHex().toString(16).padStart(6,'0'),1.08);
    return true;
  }

  /** Luffy's second press comes on his own arms: both palms of the Bazooka, the burning fist, or the hands that pull him after a foe. */
  private stretchInto(cast:UltimateCast,plan:StepPlan):void {
    if(!this.elasticLimbs || !this.isLuffyFighter() || !this.rig.root.visible || (plan.kind!=='burst' && plan.kind!=='chase'))return;
    const rocket=plan.kind==='chase',red=!rocket && !this.isPreTimeskipLuffy(),w=cast.spec.windup;
    this.triggerLuffyElasticStretch({
      limb:red?'rightArm':'bothArms',reach:Math.max(1.5,Math.hypot(cast.target.x-this.position.x,cast.target.z-this.position.z)),lockedPoint:this.castAimPos,
      startupSec:rocket?w*.4:w,activeSec:rocket?w*.6:.16,recoverySec:.2,rocketSlingshot:rocket,rearPullBazooka:!rocket && !red,
      giantScale:rocket?1.4:2.4,hakiCoated:red,flaming:red,corkscrew:red,
    },this.getLuffyVisualFormTier());
    this.sound.playRubberSnap();
  }

  private updateStepCast(atk:ActiveAttackData){
    const a=atk.targeted!,{cast,plan}=a,{spec}=cast,progress=Math.min(1,atk.elapsed/spec.windup);
    this.facingYaw=this.castAimYaw;
    this.velocity.x=this.velocity.z=0;
    if(a.impacted)return;
    if(a.driveMotion){
      const at=ultimateTravel(cast,progress);
      this.position.set(at.x,at.y,at.z);
      this.velocity.y=0;
    }
    if(progress<1)return;
    a.impacted=true;
    a.damageBeat=0;
    if(!this.rig.root.visible)return;
    this.sound.playUltimateAccent(spec.theme);
    this.sound.playFinisherBoom();
    if(!atk.drawn)this.vfx.stepArt.land(cast,this.stepHero(a.ground,!!a.enemy,false),plan!);
  }

  private stepSelf?:StepHero;
  /** This hero as the pictures of its R see it. */
  public stepHero(ground:number,foe:boolean,own:boolean):StepHero {
    const me=this.stepSelf??={id:this.spec.id,form:0,snake:false,profile:this.getFormSyncProfile(),root:this.rig.root,position:this.position,
      ground:0,height:2,facing:0,source:new THREE.Vector3(),foe:false,own:false};
    me.form=this.formIndex;
    me.snake=this.subMode==='snakeman';
    me.profile=this.getFormSyncProfile();
    me.height=this.getRenderedWorldHeight();
    me.facing=this.facingYaw;
    me.ground=ground;
    me.foe=foe;
    me.own=own;
    me.tint=this.outfitTint;
    me.source.copy(this.sampleStrikeSource(this.activeAttack??REST_HAND,this.facingYaw,me.height));
    return me;
  }

  private updateAimedUltimate(atk:ActiveAttackData) {
    const a=atk.targeted!;
    const {cast,ground}=a;
    const progress=Math.min(1,atk.elapsed/cast.spec.windup);
    if (atk.isGatlingStorm && !atk.gatlingFinisherTriggered && atk.elapsed>=cast.spec.windup+channelDuration(cast.spec)-(this.isGear3Active() ? .19 : .13)) {
      atk.gatlingFinisherTriggered=true;
      const reach=Math.hypot(cast.target.x-cast.origin.x,cast.target.z-cast.origin.z);
      this.elasticLimbs?.gatlingPool.triggerFinisherPunch(reach/Math.max(.1,this.elasticLimbs.group.scale.z),this.isGear3Active()?10:2);
      this.sound.playRubberSnap();
    }
    this.facingYaw=this.castAimYaw;
    this.velocity.x=this.velocity.z=0;
    if (cast.spec.travel==='soar' && a.driveMotion) {
      // Stays in the air through the whole channel, not only on the way there.
      const at=ultimateTravel(cast,atk.elapsed/cast.spec.windup);
      this.position.set(at.x,at.y,at.z);
      this.velocity.y=0;
    }
    const beat=ultimateBeat(cast.spec,atk.elapsed);
    const channel=cast.spec.channel;
    if (a.impacted && beat===a.damageBeat) return;
    if (beat>=0) {
      a.damageBeat=beat;
      a.victims.clear();
      if (this.spec.id==='kaido' && cast.spec.theme==='beam' && !a.beamSpawned && this.rig.root.visible && !atk.drawn) {
        a.beamSpawned=true;
        const isFlame=this.isKaidoFlameDragonActive();
        const standH=this.getRenderedWorldHeight();
        const aimDirX=Math.sin(this.castAimYaw);
        const aimDirZ=Math.cos(this.castAimYaw);
        _tmpJawOrigin
          .copy(this.position)
          .add(new THREE.Vector3(aimDirX*2.8,0,aimDirZ*2.8))
          .setY(this.position.y+Math.min(6.4,standH*0.65));
        const targetPos3=_tmpImpact.set(cast.target.x,ground+1.5,cast.target.z);
        const beamDist=Math.max(24,Math.min(cast.spec.range,Math.hypot(targetPos3.x-_tmpJawOrigin.x,targetPos3.z-_tmpJawOrigin.z)+8));
        _tmpDownDir.subVectors(targetPos3,_tmpJawOrigin);
        if (_tmpDownDir.lengthSq()<0.01) _tmpDownDir.set(aimDirX,0,aimDirZ);
        _tmpDownDir.normalize();
        const remDuration=Math.max(1.25,channelDuration(cast.spec)+0.42-Math.max(0,atk.elapsed-cast.spec.windup));
        if (isFlame) {
          this.vfx.spawnPlasmaDome(this.position,0x9333ea,0xff5500,2.0,18.0,0.62);
          this.vfx.spawnPlasmaDome(_tmpJawOrigin,0xff4500,0xfef08a,2.2,14.5,0.5);
          this.vfx.spawnSpiralFireTunnel(_tmpJawOrigin,this.castAimYaw,0xff4500,11);
          this.vfx.spawn3DLightningArcs(this.position,12,0xa855f7,2.25);
          this.vfx.spawn3DLightningArcs(_tmpJawOrigin,10,0xc084fc,2.0);
        }
        this.projectiles.spawn({
          ownerSlot:this.slot,
          kind:'bolo_breath_beam',
          origin:_tmpJawOrigin,
          direction:_tmpDownDir,
          range:beamDist,
          duration:remDuration,
          radius:cast.spec.radius,
          tickInterval:0.16,
          damage:atk.damage,
          knockback:28,
          color:isFlame?0xff4500:0xff5500,
          secondaryColor:0xfef08a,
          lightningColor:isFlame?0xa855f7:undefined,
          beamScale:isFlame?2.15:1.15,
          burn:true,
          guardBreak:true,
          hakiLightning:true,
          isUltimateProjectile:true,
          ultCastId:atk.ultCastId??0,
          aoeSplashRadius:isFlame?24.5:13.0,
          visualOnly:true,
        });
      }
      if (channel && this.rig.root.visible) {
        const last=beat===channel.pulses-1;
        if(cast.spec.phantom){
          this.sound.playSwordSlash();
          if(!atk.drawn)(this.phantomCuts??=new PhantomCuts()).emit(this.vfx,cast,beat,ground);
        } else if (cast.spec.theme==='barrage') this.sound.playGatlingHit(beat+1);
        else this.sound.playBeamPulse(this.spec.id==='kaido' || this.spec.id==='loki_elbaf',last,channel.interval);
        if(this.spec.id==='loki_elbaf' && (beat===0 || last))this.sound.playThunder();
        const isFlameBeam=!atk.drawn && this.spec.id==='kaido' && this.isKaidoFlameDragonActive();
        if(!atk.drawn)this.vfx.spawnShockwave(this.castAimPos,this.spec.id==='kaido'?0xff5500:this.getFormAccentHex(),
          .75,Math.min(18,cast.spec.radius*(isFlameBeam?1.45:1))*(last?1.55:1),.44);
        if (isFlameBeam) {
          this.vfx.spawnShockwave(this.castAimPos,0xa855f7,.85,Math.min(22,cast.spec.radius*1.65)*(last?1.6:1),.48);
          this.vfx.spawn3DLightningArcs(this.castAimPos,last?12:5,0xa855f7,last?2.2:1.6);
        }
        if (last) {
          if (atk.drawn) {
            // The last blow is part of the drawing.
          } else if (atk.isGatlingStorm) {
            if (this.isGear3Active()) this.vfx.spawnGroundCrater(this.castAimPos,cast.spec.radius,0xd99862,.82);
          } else ultimatePulse(this.vfx,this.spec.id,this.getFormSyncProfile(),cast,1,ground,true,this.formIndex);
          this.sound.playFinisherBoom();
        }
      }
      if (a.impacted) return;
    }
    if (cast.spec.motion!=='cast' && cast.spec.travel!=='soar' && a.driveMotion) {
      const at=ultimateTravel(cast,progress);
      this.position.set(at.x,at.y,at.z);
      this.velocity.y=0;
    }
    const visible=this.rig.root.visible;
    const pulse=Math.floor(progress*(cast.spec.phantom?2:this.vfx.reducedStrikeFx?3:6));
    if (progress<1) {
      if(cast.spec.phantom && visible && pulse!==a.pulse)
        this.sound.playDash();
      if (pulse!==a.pulse && visible && !atk.isGatlingStorm && !atk.drawn) {
        if (this.spec.id==='kaido' && this.isKaidoFlameDragonActive()) {
          this.vfx.spawn3DLightningArcs(this.position,5,0xa855f7,1.65);
          // One blast every half second: a dome on each beat hid the dragon behind its own fire.
          if (a.pulse<0 || pulse%3===0) this.vfx.spawnFireExplosion(this.position,0xff4500,1.25);
        }
        if (!this.isLuffyFighter() || (a.pulse<0 && cast.spec.requiredPassiveStacks)) ultimatePulse(this.vfx,this.spec.id,this.getFormSyncProfile(),cast,a.pulse<0?0:progress,ground,false,this.formIndex);
        if (a.pulse<0 && this.isGear5Active()) this.vfx.spawnBajrangColossalFistStrike(this.position,this.castAimPos);
        if (a.pulse<0 && this.isGear4Active() && this.subMode==='boundman')
          this.vfx.spawnKingKongGunSkyStrike(this.position,this.castAimPos);
      }
      a.pulse=pulse;
      return;
    }
    a.impacted=true;
    if (channel) return;
    if (visible) {
      this.sound.playUltimateAccent(cast.spec.theme);
      if (this.isLuffyFighter() && this.isGear4Active() && this.subMode === 'snakeman') {
        // The crest already supplies the impact rings and lightning.
        this.sound.playRubberSnap();
      } else if (atk.drawn) {
        // The blow is part of the drawing.
      } else if (this.spec.id === 'luffy_post_ts' && this.formIndex === 2) {
        this.vfx.spawnShockwave(this.castAimPos, 0xffe0b3, .5, 10, .38);
        this.vfx.spawnGroundCrater(this.castAimPos, cast.spec.radius, 0xb97953, .8);
        this.vfx.spawn3DLightningArcs(this.castAimPos, 7, 0xbe123c, 1.4);
      } else if (atk.isGatlingStorm) {
        const giant=this.isGear3Active();
        this.vfx.spawnShockwave(this.castAimPos,giant?0xffe2b6:0xffeef2,.35,giant?10:5,.36);
        if (giant) this.vfx.spawnGroundCrater(this.castAimPos,cast.spec.radius,0xd99862,.82);
      } else ultimatePulse(this.vfx,this.spec.id,this.getFormSyncProfile(),cast,1,ground,true,this.formIndex);
      this.sound.playFinisherBoom();
    }
  }

  public startSkill(
    slot: SkillSlot,
    opponentPos: THREE.Vector3,
    trainingInfiniteRage: boolean,
    trainingInfiniteCooldowns = false,
    beat?: SkillBeat,
    aimed?: UltimateCast
  ): boolean {
    if (!aimed && this.silenceSec>0) return false;
    // Intercept bought Combo Cancel Techniques cleanly before metered skill checks!
    const chainStr = this.comboChain.join('');
    const isUSlot = slot === 'U_neutral' || slot === 'W_U' || slot === 'S_U';
    const isISlot = slot === 'I_neutral' || slot === 'W_I' || slot === 'S_I';
    const inBasicOrGuard =
      this.canAct() ||
      this.state === 'attack' ||
      this.state === 'dash' ||
      this.state === 'guard' ||
      this.state === 'perfect_guard';

    if ((!beat || (beat.stage === 1 && beat.taps < 2)) && inBasicOrGuard && this.equippedComboTechs.length > 0) {
      if (isISlot && this.jkiFeintWindowTimer > 0 && this.equippedComboTechs.includes('combo_jki')) {
        return this.startComboMove('combo_jki', null, opponentPos);
      }
      if (isUSlot && this.dashGuardJChainTimer > 0 && this.equippedComboTechs.includes('combo_kju')) {
        return this.startComboMove('combo_kju', null, opponentPos);
      }
      if (
        isUSlot &&
        (slot === 'W_U' || !this.isGrounded) &&
        chainStr === 'JJ' &&
        this.equippedComboTechs.includes('combo_wjju')
      ) {
        return this.startComboMove('combo_wjju', null, opponentPos);
      }
      if (
        isISlot &&
        slot === 'S_I' &&
        chainStr === 'JJ' &&
        this.equippedComboTechs.includes('combo_sjji')
      ) {
        return this.startComboMove('combo_sjji', null, opponentPos);
      }
      if (slot === 'I_neutral' && chainStr === 'JJ' && this.equippedComboTechs.includes('combo_jji')) {
        return this.startComboMove('combo_jji', null, opponentPos);
      }
      if (slot === 'U_neutral' && chainStr === 'JJJ' && this.equippedComboTechs.includes('combo_jjju')) {
        return this.startComboMove('combo_jjju', null, opponentPos);
      }
    }

    // U -> I Dual Skill Resonance Chain ('combo_ui_chain')
    const canUiSkillChain =
      isISlot &&
      this.equippedComboTechs.includes('combo_ui_chain') &&
      (this.uiSkillChainWindowTimer > 0 ||
        (this.state === 'skill' &&
          this.activeAttack &&
          (this.activeAttack.skillSlot === 'U_neutral' ||
            this.activeAttack.skillSlot === 'W_U' ||
            this.activeAttack.skillSlot === 'S_U') &&
          this.activeAttack.elapsed >= this.activeAttack.startupSec * 0.75));
    if (canUiSkillChain && usesRageForSkills(this.spec.id) && !trainingInfiniteRage && this.rage < 100 && (!beat || beat.taps === 0)) {
      // Zero-rage Resonance Finisher fallback when under 1 Rage Bar!
      return this.startComboMove('combo_ui_chain', null, opponentPos);
    }

    // J -> J -> L -> O Launcher-into-Ultimate Overdrive ('combo_jjlo')
    const canJjloUltChain =
      slot === 'O_ult' &&
      this.equippedComboTechs.includes('combo_jjlo') &&
      (this.jjloLauncherWindowTimer > 0 ||
        (this.activeAttack && this.activeAttack.comboMoveId === 'sky_launcher'));
    if (canJjloUltChain && usesRageForSkills(this.spec.id) && !trainingInfiniteRage && this.rage < 200) {
      return this.startComboMove('combo_jjlo', null, opponentPos);
    }

    const linking = beat && this.activeAttack && !this.activeAttack.isUltimate &&
      this.activeAttack.elapsed >= this.activeAttack.startupSec + this.activeAttack.activeSec;
    const canCancelTransform = this.state === 'transform' && this.stateTimer <= 0.48;
    if (
      !aimed && !this.canAct() && !linking &&
      !this.canHitCancel() &&
      !canCancelTransform &&
      !canUiSkillChain &&
      !canJjloUltChain
    ) {
      return false;
    }
    const skill = this.activeSkills[slot];
    if (!skill) return false;

    const isUlt = slot === 'O_ult';
    const ultSpec=isUlt ? ultimateSpec(this.spec.id,this.formIndex,this.subMode==='snakeman') : undefined;
    if (!aimed && ultSpec && !trainingInfiniteCooldowns && !this.hasUltimateCharge(ultSpec)) return false;
    const baseRageCost = getSkillRageCost(slot, skill);
    const rawRageCost = this.isMobaHero
      ? getMobaSkillRageCost(slot, baseRageCost)
      : baseRageCost;
    const rageCost = canJjloUltChain
      ? Math.min(rawRageCost, 200)
      : canUiSkillChain && rawRageCost > 0
        ? Math.round(rawRageCost * 0.5)
        : rawRageCost;

    // Enforce cooldown for Normal skills (and light cooldown on metered moves)
    if (!trainingInfiniteCooldowns && this.cooldowns[slot] > 0) {
      if (beat) this.emitThrottledStatusText(beat.label + ' · ' + this.cooldowns[slot].toFixed(1) + 's',
        '#94a3b8', 0.8, 600, 'cd_' + slot);
      return false;
    }

    // Enforce 3-Bar Rage cost: Normal (0), EX (100 = 1 Bar), Super (200 = 2 Bars), Ultimate (300 = 3 Bars)
    if (!trainingInfiniteRage && rageCost > 0 && this.rage < rageCost) {
      if (beat && beat.slot === slot) return this.startEnergyLink(beat, skill, opponentPos);
      this.emitThrottledStatusText('THIẾU NỘ!', '#f59e0b', 0.9, 1500, 'no_rage');
      return false;
    }

    // Sidegrade Skill Variant multipliers (0% Pay-to-Win: balanced range/damage/cooldown trade-offs!)
    const isSlot1Group = slot === 'U_neutral' || slot === 'W_U' || slot === 'S_U';
    const isSlot2Group = slot === 'I_neutral' || slot === 'W_I' || slot === 'S_I';
    const variant = isSlot1Group
      ? this.skill1Variant
      : isSlot2Group
        ? this.skill2Variant
        : { rangeMult: 1, damageMult: 1, cooldownMult: 1 };

    // Fast-regen Skill Energy gate for non-metered normal skills so Skill-Heavy Combat flows continuously!
    const energyCost = rageCost === 0 && !isUlt ? 22 : 0;
    if (!trainingInfiniteCooldowns && energyCost > 0 && this.skillEnergy < energyCost) {
      this.emitThrottledStatusText('THIẾU NĂNG LƯỢNG', '#38bdf8', 0.86, 1500, 'no_energy');
      return false;
    }

    if (!trainingInfiniteRage && rageCost > 0) {
      this.rage = Math.max(0, this.rage - rageCost);
    }
    if (!trainingInfiniteCooldowns && energyCost > 0) {
      this.skillEnergy = Math.max(0, this.skillEnergy - energyCost);
    }

    if(this.rig.root.visible && (this.slot===1 || isUlt || !this.isMobaHero)){
      this.sound.playSkillVoice(this.spec.id,this.formIndex,this.subMode==='snakeman',slot,this.slot===1);
    }
    const channel = breathSlot(this.spec.id, this.formIndex, slot);
    const shape = channel && breathShape(channel, this.isMobaHero, variant.rangeMult);
    const isSnakemanSkyRain = skill.type === 'black_mamba_sky_rain';
    const rainRadius = isSnakemanSkyRain ? skyRainRadius(this.isMobaHero, variant.rangeMult) : undefined;
    const isGear5Kaminari = skill.type === 'gear5_kaminari_throw_lightning';
    const forwardVolley = this.isLuffyFighter() && slot === 'U_neutral' && !isSnakemanSkyRain;
    const volleyRange = Math.max(14,skill.range ?? 0);
    const volleyReach = Number((volleyRange * variant.rangeMult).toFixed(2));
    const rival = opponentPos, skillReach = forwardVolley ? (this.isMobaHero ? mobaAttackReach(volleyReach) : volleyReach) : isSnakemanSkyRain ? SKY_RAIN.range : shape?.length ?? Math.min(this.reachCap, mobaAttackReach(skill.range ?? skill.aoeRadius ?? (isUlt ? 14 : 9)));
    if (!aimed) opponentPos = this.beginAim(opponentPos, skillReach, this.isZoroWE(slot) || isGear5Kaminari, isSnakemanSkyRain || isGear5Kaminari);
    if (!aimed) this.faceTarget(opponentPos);
    if (this.isZoroWE(slot) || isGear5Kaminari) {
      this.castAimOrigin.copy(this.position);
      this.castAimPos.copy(opponentPos);
      this.yawDampState.yaw=this.castAimYaw=this.facingYaw;
    }
    const effStats = this.effectiveCombatStats;
    const hasteMult = Math.max(0.55, 1 - (this.isMobaHero ? this.riftHaste : effStats.cooldownHastePct) / 100);
    if (!aimed && trainingInfiniteCooldowns) {
      this.cooldowns[slot] = 0.22;
    } else if (!aimed && ultSpec) {
      this.cooldowns[slot] = ultSpec.cooldownSec * hasteMult;
    } else if (!aimed) {
      const baseCd = skill.cd ?? (rageCost === 0 ? 3.2 : 1.8);
      this.cooldowns[slot] = Number((baseCd * variant.cooldownMult * hasteMult).toFixed(2));
    }

    const breath = shape && { ...shape, yaw: this.aimDirector ? this.castAimYaw : this.facingYaw };
    const redRoc=!!aimed && this.spec.id==='luffy_post_ts' && this.formIndex===0;
    const grizzly = isUlt && this.spec.id === 'luffy_post_ts' && this.formIndex === 2;
    const kingCobra = isUlt && this.isLuffyFighter() && this.isGear4Active() && this.subMode === 'snakeman';
    const aimedBarrage = !kingCobra && aimed?.spec.theme === 'barrage' && this.isLuffyFighter();
    const clubDrop=aimed && this.spec.id==='kaido' && aimed.spec.motion==='flight';
    const motionStyle = clubDrop ? 'overhead_cleave' : redRoc ? 'thumb_blow_giant' :
      aimed && this.spec.id==='kaido' && aimed.spec.theme==='beam' ? 'roar_mouth_beam' :
      aimedBarrage || isSnakemanSkyRain ? 'gatling_storm' : classifySkillMotionStyle(
      this.spec.id,
      this.formIndex,
      this.subMode,
      slot,
      undefined,
      skill,
      this.currentForm.id
    );
    const luffyTier = this.getLuffyVisualFormTier();
    const isGear5BajrangUlt =
      isUlt && this.isLuffyFighter() && this.isGear5Active();
    const isBoundmanKingKongUlt =
      isUlt && this.isLuffyFighter() && this.isGear4Active() && this.subMode === 'boundman';
    const rawDistToOpp = this.position.distanceTo(opponentPos);
    const horizDistToOpp = Math.hypot(
      opponentPos.x - this.position.x,
      opponentPos.z - this.position.z
    );
    const isPreTsStormUlt = isUlt && motionStyle === 'storm_spiral';
    const isLuffyGatlingEx = this.isLuffyFighter() && motionStyle === 'gatling_storm' && !isUlt;
    const isLuffyGatlingUlt = isUlt && this.isLuffyFighter() && motionStyle === 'gatling_storm';
    const hits = redRoc || grizzly || kingCobra ? 1 : isLuffyGatlingUlt
      ? 30
      : isPreTsStormUlt
        ? skill.hits ?? 24
        : isSnakemanSkyRain
          ? SKY_RAIN.waves
          : isLuffyGatlingEx
            ? 40
            : skill.hits
              ? Math.min(16, Math.max(3, Math.round(skill.hits / (isUlt ? 1 : 2))))
              : motionStyle === 'gatling_storm' || motionStyle === 'storm_spiral'
                ? 8
                : motionStyle === 'handstand_spin' || motionStyle === 'spin_tornado'
                  ? 5
                  : motionStyle === 'flurry_kick'
                    ? isUlt
                      ? 10
                      : 6
                    : 1;
    const isFlurry = hits > 1;

    this.getForwardVector(_fwd);
    const skillOrigin = _tmpOrigin.copy(this.position).setY(this.position.y + 1.85);
    const skillAccent = this.getFormAccentHex();
    const accentHex = '#' + skillAccent.toString(16).padStart(6, '0');

    const isGear5MolePistol = skill.type === 'gear5_mole_pistol';
    const isGear5WhiteStarGun = skill.type === 'white_star_gun_indent';
    const isGear5DawnWhip =
      skill.type === 'gear5_dawn_whip_spin' || skill.type === 'gear5_dawn_whip_tornado';
    const isGear5GigantStomp = skill.type === 'gear5_gigant_stomp';
    const isLoki = (this.spec.id as string) === 'loki_elbaf';
    const isLokiDragonUlt = isUlt && isLoki && this.formIndex >= 3;
    const isLokiVaultUlt = !aimed && isUlt && isLoki && this.formIndex <= 2;
    const isLokiGatlingEx = isLoki && motionStyle === 'gatling_storm' && !isUlt;
    const isLokiThrowSkill = isLoki && skill.type.includes('throw_lightning');
    const isLokiGroundSlamSkill = isLoki && motionStyle === 'ground_slam' && !isUlt;
    const isKizaruAirUlt = isUlt && (this.spec.id as string) === 'kizaru_light';

    // Tailor velocity & aerial physics to the exact anime skill motion!
    if (isGear5BajrangUlt) {
      // Phase 1 Sky Soar: Launch Sun God Nika high up into the sky (y ~ 11m - 12.5m)!
      this.velocity.x = _fwd.x * 3.0;
      this.velocity.z = _fwd.z * 3.0;
      this.velocity.y = 28.5;
      this.vfx.spawnJumpTakeoffStreak(this.position, 0xfef08a, false, true);
      this.vfx.spawnSteamOrNikaClouds(this.position, 14, 0xffffff, 5.4);
    } else if (isBoundmanKingKongUlt) {
      // Phase 1 Sky-Vault: Leap diagonally aloft over the opponent for Episode 733 King Kong Gun!
      const kkgFwdSpeed = horizDistToOpp < 7.5 ? -4.5 : 2.5;
      this.velocity.x = _fwd.x * kkgFwdSpeed;
      this.velocity.z = _fwd.z * kkgFwdSpeed;
      this.velocity.y = 27.5;
      this.vfx.spawnJumpTakeoffStreak(this.position, 0xdc2626, false, true);
      this.vfx.spawnSteamOrNikaClouds(this.position, 14, 0xf8fafc, 4.8);
      this.vfx.spawnGear3BoneBalloonBurst(this.position, this.facingYaw, true, false);
    } else if (isGear5MolePistol) {
      this.velocity.x = _fwd.x * 1.5;
      this.velocity.z = _fwd.z * 1.5;
      this.velocity.y = 0;
    } else if (isGear5WhiteStarGun) {
      this.velocity.x = _fwd.x * 31;
      this.velocity.z = _fwd.z * 31;
      this.velocity.y = 3.2;
    } else if (isGear5Kaminari) {
      this.velocity.x = _fwd.x * 2.5;
      this.velocity.z = _fwd.z * 2.5;
      this.velocity.y = 24.0;
      this.vfx.spawnJumpTakeoffStreak(this.position, 0x38bdf8, false, true);
    } else if (isGear5GigantStomp) {
      this.velocity.x = _fwd.x * 4.5;
      this.velocity.z = _fwd.z * 4.5;
      this.velocity.y = 6.8;
      this.squashX = 1.62;
      this.squashY = 1.76;
      this.syncScale();
    } else if (isLokiDragonUlt) {
      // Full Winged Black Dragon Níðhöggr plants all 4 dragon feet solidly on the ground and fires its colossal Ragnarok breath!
      this.velocity.x = 0;
      this.velocity.z = 0;
      this.velocity.y = 0;
      this.vfx.spawnShockwave(this.position, 0xfacc15, 1.4, 13.5, 0.44);
      this.vfx.spawn3DLightningArcs(this.position, 8, 0x7e22ce, 1.85);
    } else if (isLokiVaultUlt) {
      // Heroic Elbaf Sky-Vault for Ragnir Ragnarok (Forms 0–1) & Níðhöggr Hybrid Dive (Form 2)!
      this.velocity.x = _fwd.x * 9.5;
      this.velocity.z = _fwd.z * 9.5;
      this.velocity.y = 22.5;
      this.vfx.spawnShockwave(this.position, skillAccent, 1.3, 11.5, 0.42);
      this.vfx.spawn3DLightningArcs(this.position, 8, 0xfacc15, 1.75);
    } else if (isKizaruAirUlt) {
      this.velocity.x = _fwd.x * 3.5;
      this.velocity.z = _fwd.z * 3.5;
      this.velocity.y = 16.5;
    } else if (motionStyle === 'thunder_bagua_blitz') {
      this.velocity.x = _fwd.x * (isLoki ? 36 : 34);
      this.velocity.z = _fwd.z * (isLoki ? 36 : 34);
    } else if (breath) {
      // Keep the firing line stable instead of charging past a close target during Q.
      this.velocity.x = this.velocity.z = 0;
    } else if (isLokiGatlingEx) {
      this.velocity.x = _fwd.x * 14.5;
      this.velocity.z = _fwd.z * 14.5;
    } else if (isLokiThrowSkill) {
      this.velocity.x = _fwd.x * 13.5;
      this.velocity.z = _fwd.z * 13.5;
      this.velocity.y = 3.2;
    } else if (isLokiGroundSlamSkill) {
      this.velocity.x = _fwd.x * 14.0;
      this.velocity.z = _fwd.z * 14.0;
      this.velocity.y = 7.8;
    } else if (motionStyle === 'rocket_slingshot') {
      this.velocity.x = _fwd.x * 4;
      this.velocity.z = _fwd.z * 4;
    } else if (motionStyle === 'sky_meteor_drop') {
      this.velocity.x = _fwd.x * (isLoki ? 10.5 : 8.5);
      this.velocity.z = _fwd.z * (isLoki ? 10.5 : 8.5);
      // Land the short hammer vault on its contact frame (0.46 s, reduced gravity).
      this.velocity.y = isUlt ? 24.5 : isLoki && this.formIndex<2 ? 3.1 : 22.5;
      this.vfx.spawnSkyWalkRings(
        this.position,
        this.isSanjiFighter() && this.formIndex >= 2 ? 0x38bdf8 : skillAccent
      );
    } else if (motionStyle === 'overhead_cleave') {
      this.velocity.x = _fwd.x * 16;
      this.velocity.z = _fwd.z * 16;
      this.velocity.y = 7.2;
    } else if (motionStyle === 'handstand_spin' || motionStyle === 'spin_tornado') {
      this.velocity.x = _fwd.x * (isLoki ? 14.5 : 11);
      this.velocity.z = _fwd.z * (isLoki ? 14.5 : 11);
    } else if (isPreTsStormUlt) {
      this.velocity.x = _fwd.x * 3.5;
      this.velocity.z = _fwd.z * 3.5;
      this.velocity.y = 8.5;
    } else if (grizzly || kingCobra) {
      this.velocity.x = this.velocity.z = 0;
    } else if (isUlt && !isLuffyGatlingUlt) {
      this.velocity.x = _fwd.x * 8;
      this.velocity.z = _fwd.z * 8;
      this.velocity.y = this.isLuffyFighter() ? 6.5 : 3.5;
    } else if (isSnakemanSkyRain) {
      this.velocity.set(0, 0, 0);
    } else if (isLuffyGatlingEx || isLuffyGatlingUlt) {
      this.velocity.x = _fwd.x * 3.0;
      this.velocity.z = _fwd.z * 3.0;
    } else {
      this.velocity.x = _fwd.x * 6.5;
      this.velocity.z = _fwd.z * 6.5;
    }

    this.state = isUlt ? 'ultimate' : 'skill';
    this.lastMoveLabel = skill.name;

    const isThumbBlowMove =
      motionStyle === 'thumb_blow_giant' ||
      motionStyle === 'thumb_blow_corkscrew' ||
      isLuffyGatlingUlt ||
      (this.isLuffyFighter() &&
        this.isGear3Active() &&
        (motionStyle === 'giant_leg_axe' || motionStyle === 'twin_bazooka'));

    // Note: On Ultimate, GameEngine slows simDt to 0.58x for 1.36 real seconds (~0.79 sim sec),
    // and Gear 5 Bajrang Gun uses 0.56s startup so Luffy soars to y ~ 11.5m before unleashing the Colossal Island Fist!
    const startupSec = isSnakemanSkyRain ? SKY_RAIN.startup : aimed ? (aimedBarrage ? .12 : aimed.spec.windup) : kingCobra ? .68 : isBoundmanKingKongUlt
      ? 0.62
      : isGear5BajrangUlt
        ? 0.56
        : motionStyle === 'sky_meteor_drop'
          ? isUlt
            ? 0.48
            : 0.46
          : isUlt
            ? 0.36
            : isGear5MolePistol
              ? 0.16
              : isThumbBlowMove
                ? 0.34
                : motionStyle === 'twin_bazooka' || motionStyle === 'rocket_slingshot'
                  ? 0.24
                  : motionStyle === 'roar_mouth_beam'
                    ? 0.22
                    : isLuffyGatlingEx
                      ? 0.12
                      : 0.14;
    const activeSec = isSnakemanSkyRain ? SKY_RAIN.duration : breath ? breath.seconds : aimed ? ((aimedBarrage?aimed.spec.windup+.06:.32)+channelDuration(aimed.spec)) : isBoundmanKingKongUlt
      ? 0.88
      : isLuffyGatlingUlt
        ? 1.85
        : isPreTsStormUlt
          ? 1.65
          : isGear5BajrangUlt
            ? 0.76
            : isUlt
              ? isFlurry
                ? 0.92
                : 0.64
              : isLuffyGatlingEx
                ? 2.35
                : isLokiGatlingEx
                  ? 0.86
                  : motionStyle === 'handstand_spin' || motionStyle === 'spin_tornado'
                    ? 0.68
                    : motionStyle === 'roar_mouth_beam'
                      ? 0.56
                      : isFlurry
                        ? 0.58
                        : 0.28;
    const recoverySec = isBoundmanKingKongUlt
      ? 0.56
      : isUlt
        ? 0.52
        : isLuffyGatlingEx
          ? 0.34
          : 0.3;

    const skillPowerCost = usesRageForSkills(this.spec.id) ? rageCost
      : skill.tier === 'super' ? 200 : skill.tier === 'ex' ? 100 : 0;
    const skillPowerTier: 1 | 2 | 3 | 4 = isUlt
      ? 4
      : skillPowerCost >= 200
        ? 3
        : skillPowerCost >= 100
          ? 2
          : 1;
    // How far its blow reaches to all sides in front of the hero; straight ahead it goes as far as it is aimed and drawn.
    const isSnakemanRangedZigzag =
      isSnakemanSkyRain ||
      skill.type === 'snakeman_jet_culverin' ||
      skill.type === 'snakeman_hydra_flurry' ||
      (this.isLuffyFighter() && this.isGear4Active() && this.subMode === 'snakeman' && (slot === 'W_I' || slot === 'S_I' || isUlt));
    const strikeRange = isLuffyGatlingUlt
      ? 16.5
      : isPreTsStormUlt
        ? 12.5
        : isSnakemanRangedZigzag
          ? isUlt
            ? 11.5
            : skill.aoeRadius ?? 5.5
          : isGear5BajrangUlt
            ? 23.5
            : isBoundmanKingKongUlt
              ? 13.5
              : isGear5MolePistol
                ? 6.4
                : isGear5GigantStomp
                  ? skill.aoeRadius ?? 10.5
                  : isUlt
                    ? Math.max(15.5, skill.aoeRadius ?? 16.5)
                    : forwardVolley
                      ? volleyRange
                      : isLuffyGatlingEx ? 9.2
                      : this.isLuffyFighter() && this.isGear3Active()
                        ? Math.max(13.5, skill.aoeRadius ?? 13.5)
                        : motionStyle === 'thumb_blow_giant' || motionStyle === 'giant_leg_axe'
                          ? Math.max(10.2, skill.aoeRadius ?? 10.2)
                          : skill.aoeRadius ?? (skill.range ? Math.min(skill.range, 11.2) : 7.0);
    const fanReach = this.strikeReach(strikeRange * variant.rangeMult);
    // Arms that bend and fists that come up elsewhere burst where they meet the first body, and strike all along their way there.
    const flung = !isUlt && !isSnakemanSkyRain && (isSnakemanRangedZigzag || isGear5MolePistol);
    if (flung && !aimed) opponentPos = this.onTheWay?.(opponentPos)?.clone() ?? opponentPos;
    const lane = isUlt || breath || isSnakemanSkyRain ? undefined : flung ? Math.min(skillReach, Math.hypot(opponentPos.x - this.position.x, opponentPos.z - this.position.z)) : skillReach;
    // The move as this hero draws it. The older pieces below then keep only their sounds and calls.
    const rainCenter = isSnakemanSkyRain ? this.rainPoint(opponentPos) : undefined;
    const contact = isUlt || isGear5Kaminari || isSnakemanSkyRain || breath ? undefined : { pending: false, waited: 0 };
    const drawn = isGear5Kaminari
      ? this.drawKaminariWindup(this.vfx, opponentPos, startupSec)
      : aimed ? (aimed.stage ?? 0) >= UNION_STAGE ? Math.max(2.8, Math.hypot(aimed.target.x - aimed.origin.x, aimed.target.z - aimed.origin.z)) : this.drawUltimate(aimed, this.ultGround, this.ultLate) : this.drawMove(slot, rainCenter ?? opponentPos, startupSec, this.breathSec(slot, skill) ?? activeSec, skillPowerTier, rival, isLuffyGatlingEx && !isSnakemanSkyRain, skillReach, breath, rainRadius, lane ? flung ? { fan: Math.min(lane, 6), lane: lane + fanReach } : { fan: fanReach, lane } : undefined, contact);
    const vfx = drawn ? NO_VFX : this.vfx;

    if (isThumbBlowMove) {
      this.sound.playBoneBalloonInflate();
      this.squashX = 1.24;
      this.squashY = 1.12;
      vfx.spawnGear3BoneBalloonBurst(
        this.position,
        this.facingYaw,
        !this.isPreTimeskipLuffy(),
        Boolean(skill.burn)
      );
    }

    if (isUSlot) {
      this.uiSkillChainWindowTimer = 0.95;
    } else if (canUiSkillChain) {
      this.uiSkillChainWindowTimer = 0;
      vfx.spawnConquerorSkySplit(this.position, opponentPos, 0xc084fc);
    }
    if (canJjloUltChain) {
      this.jjloLauncherWindowTimer = 0;
    }

    vfx.spawnDeluxeSkillBurst(
      this.position,
      this.facingYaw,
      skillAccent,
      isUlt ? 0xfef08a : 0xffffff,
      skillPowerTier
    );
    const audioTier = isUlt
      ? 'ult'
      : skillPowerTier === 3
        ? 'super'
        : skillPowerTier === 2
          ? 'ex'
          : 'normal';
    this.sound.playHeroSkillCast(
      resolveHeroAudioArchetype(this.spec.id, skill.type),
      audioTier,
      this.spec.id
    );

    const isLuffyBoundman =
      this.isLuffyFighter() && this.isGear4Active() && this.subMode === 'boundman';
    const isLuffySnakeman =
      this.isLuffyFighter() && this.isGear4Active() && this.subMode === 'snakeman';

    if (isLuffyBoundman) {
      // Heavy pneumatic muscle compression + Twin Kong Organ shockwaves!
      this.squashX = 1.24;
      this.squashY = 0.84;
      vfx.spawnKongOrganShockwaves(this.position, this.facingYaw, 0xdc2626);
    } else if (isLuffySnakeman) {
      // Zig-zag multi-vertex ricocheting Python / Black Mamba / King Cobra strikes
      if (isUlt) {
        vfx.spawnKingCobraCoil(
          this.position,
          aimed ? this.castAimPos : opponentPos,
          0x05d9f2,
          0xffd447,
          startupSec,
          () => this.elasticLimbs?.strikeTip
        );
      } else if (isSnakemanSkyRain || skill.type === 'snakeman_hydra_flurry') {
        vfx.spawnBlackMambaTriangleBarrage(this.position, opponentPos, 0xf43f5e, 0xe879f9);
      } else {
        vfx.spawnSonicCone(skillOrigin, this.facingYaw, 0xe11d48, 1.55, 22);
        vfx.spawnAirPopRing(skillOrigin, _fwd, 0xff002b, 1.25);
      }
    }

    if (isUlt) {
      if (!aimed) this.invulnTimer = 2.25;
      this.sound.playUltimateCharge();
      if (!aimed) this.cb.onTriggerUltimateCinematic?.(
        this.slot,
        skill.name.toUpperCase(),
        `${this.spec.name} · CHIÊU CUỐI`,
        accentHex
      );
      if (!aimed) this.cb.onBanner(skill.name.toUpperCase(), `${this.spec.name} — ULTIMATE ART`, accentHex);
      if (!aimed) vfx.spawnEnergyPillar(this.position, skillAccent, 3.4, 25, 0.95);
      if (!aimed) vfx.spawnSonicCone(skillOrigin, this.facingYaw, skillAccent, 2.35, 23);
      if (this.isPreTimeskipLuffy() || aimedBarrage) {
        vfx.spawnSteamOrNikaClouds(
          this.position,
          14,
          this.isGear2Active() ? 0xffccd5 : 0xffffff,
          4.8
        );
      } else if (!aimed || this.getFormSyncProfile().conquerorLightning) {
        vfx.spawnHakiLightningBurst(this.position, aimed?5:14, skillAccent);
      }

      if (aimed && !this.isLuffyFighter()) {
        // Timed geometry and impacts are driven by the aimed attack clock.
      } else if (isGear5BajrangUlt) {
        // Sky-filling Bajrang Gun + billowing white cloud ring + golden-red Conqueror's Haki lightning!
        vfx.spawnEnergyPillar(this.position, 0xfef08a, 4.2, 29, 1.05);
        vfx.spawnGear5DawnStarBurst(this.position, opponentPos, 0xfef08a);
        vfx.spawnConquerorSkySplit(this.position, opponentPos, 0xdc2626);
        vfx.spawnSteamOrNikaClouds(this.position, 16, 0xffffff, 5.8);
      } else if ((this.spec.id as string) === 'bigmom_soul') {
        if (this.formIndex >= 1) {
          vfx.spawnConquerorSkySplit(this.position, opponentPos, 0xec4899);
          vfx.spawnEnergyPillar(this.position, 0xe879f9, 4.0, 27, 0.95);
        } else {
          vfx.spawnEnergyPillar(this.position, 0xf43f5e, 3.5, 24, 0.85);
        }
      } else if (this.spec.id === 'loki_elbaf') {
        if (this.formIndex <= 1) {
          vfx.spawnConquerorSkySplit(this.position, opponentPos, skillAccent);
          vfx.spawnHakiLightningBurst(this.position, 14, 0xdc2626);
          vfx.spawnEnergyPillar(this.position, 0xfacc15, 3.2, 26, 0.85);
        } else if (this.formIndex === 2) {
          vfx.spawnNidhoggrClawStorm(this.position, opponentPos, this.facingYaw, 0xa855f7, 0xfacc15);
          vfx.spawnConquerorSkySplit(this.position, opponentPos, 0xfacc15);
        } else {
          vfx.spawnConquerorSkySplit(this.position, opponentPos, 0xfacc15);
          vfx.spawnEnergyPillar(this.position, 0x7e22ce, 4.4, 30, 0.95);
        }
      } else if (this.spec.id === 'jinbe_tide') {
        vfx.spawnWaterVortexSurge(this.position, opponentPos, 0x0ea5e9);
        this.cb.onTriggerTsunami?.(2.8);
      } else if (this.isSwordFighter()) {
        vfx.spawnHundredSlashFreeze(opponentPos, skillAccent);
      } else if ((this.spec.id as string) === 'law_surgeon') {
        vfx.spawnOpeSurgicalRoom(opponentPos, this.facingYaw, 0x06b6d4, 0x4ade80);
      } else if (
        this.isSanjiFighter() ||
        (this.spec.id as string) === 'kizaru_light' ||
        (this.spec.id as string) === 'enel_god' ||
        (this.spec.id as string) === 'doflamingo_string'
      ) {
        if (this.isSanjiFighter()) {
          vfx.spawnIfritPlasmaHelix(
            this.position,
            opponentPos,
            skillAccent,
            this.formIndex >= 2 ? 0xf0f9ff : 0xfef08a
          );
        }
        vfx.spawnLightningCage(opponentPos, skillAccent);
        if ((this.spec.id as string) === 'doflamingo_string') {
          vfx.spawnBirdcageThreadStorm(opponentPos, 0xec4899, 0xf9a8d4);
        }
      } else if (
        (this.spec.id as string) === 'whitebeard_quake' ||
        (this.spec.id as string) === 'blackbeard_dark' ||
        (this.spec.id as string) === 'sengoku_buddha'
      ) {
        vfx.spawnQuakeAirShatter(opponentPos, 0xe2e8f0, skillAccent);
        this.cb.onGroundImpact?.(opponentPos, 7.5, skillAccent);
        if (this.formIndex >= 1) {
          this.cb.onTriggerTsunami?.(3.0);
        }
      } else if ((this.spec.id as string) === 'marco_phoenix') {
        vfx.spawnPhoenixWingNova(this.position, this.facingYaw, 0x06b6d4, 0xfbbf24);
        if (!aimed && this.formIndex >= 2) {
          const heal = Math.round(this.maxHp * 0.08);
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.cb.onFloatingText(this.position, `TÁI SINH +${heal} HP`, '#22d3ee', 1.15);
        }
      } else if (
        (this.spec.id as string) === 'akainu_magma' ||
        (this.spec.id as string) === 'ace_flame' ||
        this.isKaidoFlameDragonActive()
      ) {
        vfx.spawnFireExplosion(opponentPos, 0xea580c, 2.4);
        vfx.spawnPlasmaDome(opponentPos, 0xdc2626, 0xfacc15, 1.2, 8.5, 0.56);
      } else if (this.isKaidoHybridActive()) {
        vfx.spawnConquerorSkySplit(this.position, opponentPos, 0x9333ea);
        vfx.spawnLightningCage(opponentPos, 0xdc2626);
      } else if ((this.spec.id as string) === 'kaido') {
        this.cb.onTriggerTsunami?.(2.8);
      } else if (this.isLuffyFighter() && this.isGear3Active()) {
        vfx.spawnGear3BoneBalloonBurst(
          this.position,
          this.facingYaw,
          !this.isPreTimeskipLuffy(),
          Boolean(skill.burn)
        );
        if (!grizzly) vfx.spawnShockwave(
          opponentPos,
          this.isPreTimeskipLuffy() ? 0xf8fafc : 0x9333ea,
          1.4,
          10.5,
          0.55
        );
      }
    } else {
      const tierBadge =
        skillPowerCost >= 200 ? ' [SIÊU CHIÊU]' : skillPowerCost >= 100 ? ' [EX]' : '';
      this.cb.onFloatingText(
        this.position,
        `${skill.name.toUpperCase()}${tierBadge}`,
        accentHex,
        skillPowerCost >= 100 ? 1.18 : 1.04
      );
      if (isGear5DawnWhip) {
        vfx.spawnShockwave(this.position, 0xffffff, 1.2, 11.5, 0.42);
        vfx.spawnShockwave(this.position, 0xfef08a, 0.9, 9.2, 0.36);
        vfx.spawnSteamOrNikaClouds(this.position, 11, 0xffffff, 4.2);
      } else if (isGear5WhiteStarGun) {
        vfx.spawnGear5DawnStarBurst(this.position, opponentPos, 0xfef08a);
        vfx.spawnGear5ComicStarPop(this.position, 5);
      } else if (isGear5Kaminari) {
        _tmpSkyOrigin.set(this.position.x, this.position.y + 16.5, this.position.z);
        vfx.spawnSimplexLightningBolt(_tmpSkyOrigin, skillOrigin, {
          colorHex: 0x2563eb,
          coreHex: 0xf0f9ff,
          width: 0.44,
          displacement: 1.35,
          duration: 0.42,
          segments: 16,
          branches: 3,
        });
        vfx.spawn3DLightningArcs(skillOrigin, 7, 0x38bdf8, 1.32);
        vfx.spawnShockwave(skillOrigin, 0x38bdf8, 0.55, 4.6, 0.24);
      } else if (isGear5GigantStomp) {
        vfx.spawnShockwave(this.position, 0xffffff, 1.4, 15.8, 0.48);
        vfx.spawnShockwave(this.position, 0xfef08a, 1.1, 13.2, 0.42);
        vfx.spawnSteamOrNikaClouds(this.position, 14, 0xffffff, 5.2);
        this.cb.onGroundImpact?.(this.position, 10.5, 0xfef08a);
      }
      if ((this.spec.id as string) === 'jinbe_tide') {
        vfx.spawnWaterVortexSurge(this.position, opponentPos, 0x0ea5e9);
        this.sound.playWaterSplash();
      } else if ((this.spec.id as string) === 'loki_elbaf') {
        const lokiHScale = THREE.MathUtils.clamp(this.getRenderedWorldHeight() / 3.2, 1.35, 2.25);
        _tmpOrigin.set(
          this.position.x + _fwd.x * (1.35 * lokiHScale),
          this.position.y + 1.52 * lokiHScale,
          this.position.z + _fwd.z * (1.35 * lokiHScale)
        );
        if (motionStyle === 'spin_tornado') {
          vfx.spawnLokiThunderVortex(
            this.position,
            skill.aoeRadius ?? 9.5,
            skillAccent,
            0xfacc15,
            this.formIndex <= 1
          );
          this.sound.playHakiClash();
        } else if (motionStyle === 'thunder_bagua_blitz') {
          vfx.spawnHakiLightningBurst(this.position, 10, 0xdc2626);
          vfx.spawnSonicCone(_tmpOrigin, this.facingYaw, skillAccent, 2.0, 24);
          if (this.formIndex >= 2) {
            vfx.spawnNidhoggrClawStorm(
              this.position,
              opponentPos,
              this.facingYaw,
              0xa855f7,
              0xfacc15
            );
          }
          this.sound.playHakiClash();
        } else if (isLokiGatlingEx) {
          if (this.formIndex <= 1) {
            vfx.spawnLokiRagnirCleaveArc(_tmpOrigin, this.facingYaw, 1, {
              formIndex: this.formIndex,
              isHeavy: true,
              scale: lokiHScale,
              waveSpeed: 16,
              motionStyle,
            });
          } else {
            vfx.spawnNidhoggrClawRend(_tmpOrigin, this.facingYaw, 1, {
              formIndex: this.formIndex,
              isHeavy: true,
              scale: lokiHScale,
              motionStyle,
            });
          }
          this.sound.playHakiClash();
        } else if (isLokiThrowSkill) {
          vfx.spawn3DLightningArcs(_tmpOrigin, 8, 0xfacc15, 1.55);
          vfx.spawn3DLightningArcs(_tmpOrigin, 6, skillAccent, 1.45);
          this.sound.playHakiClash();
        } else if (motionStyle === 'roar_mouth_beam') {
          vfx.spawnShockwave(_tmpOrigin, 0xfacc15, 0.9, 7.2, 0.34, Math.PI * 0.5);
          vfx.spawn3DLightningArcs(_tmpOrigin, 8, 0x7e22ce, 1.7);
          this.sound.playFireWhoosh();
        } else {
          vfx.spawnShockwave(this.position, skillAccent, 0.95, 7.6, 0.34);
          vfx.spawn3DLightningArcs(this.position, 8, 0xfacc15, 1.65);
          this.sound.playHakiClash();
        }
      } else if ((this.spec.id as string) === 'enel_god') {
        if (skillPowerCost >= 100 || this.formIndex >= 1) {
          vfx.spawnRagnirThunderFall(opponentPos, 0x38bdf8, 0xfde047);
        }
        this.sound.playHakiClash();
      } else if (
        (this.isLuffyFighter() &&
          this.isGear2Active() &&
          (skill.type.includes('red_hawk') || skill.burn)) ||
        (this.spec.id as string) === 'akainu_magma' ||
        (this.spec.id as string) === 'ace_flame'
      ) {
        vfx.spawnSpiralFireTunnel(skillOrigin, this.facingYaw, 0xf97316, 9);
        this.sound.playFireWhoosh();
      } else if (this.isSwordFighter()) {
        this.sound.playSwordSlash();
        if ((this.spec.id as string) === 'law_surgeon' && skillPowerCost >= 100) {
          vfx.spawnOpeSurgicalRoom(opponentPos, this.facingYaw, 0x06b6d4, 0x4ade80);
        } else {
          vfx.spawnCrossSlashScar(this.position, this.facingYaw, skillAccent, 1.95);
        }
        if (skillPowerCost >= 200 && (this.spec.id as string) !== 'law_surgeon') {
          vfx.spawnHundredSlashFreeze(opponentPos, skillAccent);
        }
      } else if (this.isSanjiFighter()) {
        if (motionStyle === 'soru_blink') {
          this.sound.playTeleportBlink();
          vfx.spawnSoruVanishBurst(this.position, skillAccent);
        } else if (motionStyle === 'handstand_spin') {
          this.sound.playFireWhoosh();
          vfx.spawnIfritPlasmaHelix(
            this.position,
            opponentPos,
            skillAccent,
            this.formIndex >= 2 ? 0xf0f9ff : 0xfef08a
          );
        } else if (motionStyle === 'sky_summon_ult') {
          this.sound.playFireWhoosh();
          vfx.spawnEnergyPillar(this.position, skillAccent, 2.4, 18, 0.62);
          vfx.spawnPlasmaDome(opponentPos, skillAccent, 0xfef08a, 1.0, 6.8, 0.45);
        } else if (motionStyle === 'beam_cast') {
          this.sound.playFireWhoosh();
          vfx.spawnCrossSlashScar(opponentPos, this.facingYaw, skillAccent, 1.8);
        } else if (motionStyle === 'vertical_split_kick') {
          this.sound.playFireWhoosh();
          vfx.spawnSonicCone(skillOrigin, this.facingYaw, skillAccent, 1.65, 19);
        } else if (motionStyle === 'sky_meteor_drop') {
          this.sound.playFireWhoosh();
        } else {
          this.sound.playFireWhoosh();
          vfx.spawnSpiralFireTunnel(skillOrigin, this.facingYaw, skillAccent, 7);
          if (skillPowerCost >= 200) {
            vfx.spawnLightningCage(opponentPos, skillAccent);
          }
        }
      } else if (
        skill.burn ||
        skill.type.includes('fire') ||
        skill.type.includes('magma')
      ) {
        this.sound.playFireWhoosh();
        vfx.spawnSpiralFireTunnel(skillOrigin, this.facingYaw, skillAccent, 7);
      } else {
        this.sound.playPunchHeavy();
      }
      const skillProfile = this.getFormSyncProfile();
      if (!drawn) this.spawnFormSyncedStrikeVfx(
        skillOrigin,
        1,
        isUlt || skillPowerCost >= 100,
        true,
        skillProfile
      );
      if (
        !this.isPreTimeskipLuffy() &&
        (skill.hakiLightning ||
          skillProfile.conquerorLightning ||
          this.isKaidoHybridActive() ||
          this.formIndex >= 2 ||
          skillPowerCost >= 200)
      ) {
        vfx.spawnHakiLightningBurst(this.position, 6, skillProfile.conquerorGlowHex);
      } else if (this.isPreTimeskipLuffy() && (this.isGear2Active() || this.isGear3Active() || skillPowerCost >= 100)) {
        vfx.spawnSteamOrNikaClouds(
          this.position,
          6,
          this.isGear2Active() ? 0xffccd5 : 0xffffff,
          2.8
        );
      }
    }

    // Trigger Luffy's Distinct Curved Elastic Limb Trajectories & Canonical Gear 3 / Gear 4 / Gear 5 Scale!
    if (this.elasticLimbs) {
      const skillFormProfile = this.getFormSyncProfile();
      const luffyMode = skillFormProfile.luffyFormMode ?? 'base';
      const renderedHeight = this.getRenderedWorldHeight();
      const isBoundmanMode = luffyMode === 'boundman';
      const isSnakemanMode = luffyMode === 'snakeman';
      const isGear5Mode = luffyMode === 'gear5';
      const isGear2Mode = luffyMode === 'gear2';
      const allowSkillFlame = isGear2Mode || ((luffyMode === 'base' || luffyMode === 'gear3') && Boolean(skill.burn));
      const skillFlameHex = isGear2Mode
        ? (skill.burn || skill.type.includes('red_hawk') ? 0xf97316 : 0xff6b8b)
        : skillFormProfile.trailPrimaryHex;
      const isSnakemanJetCulverinSlot =
        isSnakemanMode &&
        (slot === 'S_U' ||
          slot === 'W_U' ||
          slot === 'S_I' ||
          skill.type === 'snakeman_jet_culverin');
      const isSnakemanBarrageSlot =
        isSnakemanSkyRain ||
        (isSnakemanMode && (slot === 'U_neutral' || slot === 'I_neutral')) ||
        skill.type === 'snakeman_hydra_flurry';

      if (grizzly) {
        this.triggerLuffyElasticStretch({
          limb: 'bothArms', formMode: 'gear3', grizzlyMagnum: true,
          reach: aimed ? horizDistToOpp : skill.range ?? 16.5,
          lockedPoint: aimed ? this.castAimPos : undefined,
          startupSec, activeSec, recoverySec, renderedHeight,
          giantScale: 9.2, hakiCoated: true, flaming: false,
          rearPullBazooka: true, thumbBlowInflate: true,
        }, 2);
        this.sound.playRubberSnap();
      } else if (redRoc) {
        this.triggerLuffyElasticStretch({
          limb:'rightArm', reach:horizDistToOpp, lockedPoint:this.castAimPos,
          startupSec, activeSec, recoverySec, formMode:'gear3',
          renderedHeight, redRoc:true, giantScale:8.6, hakiCoated:true, flaming:true, flameHex:0xff540b,
          overheadSlam:true, thumbBlowInflate:true, corkscrew:true,
        },2);
        this.sound.playRubberSnap();
      } else if (aimedBarrage) {
        const reach=Math.max(.8,horizDistToOpp/Math.max(.1,this.elasticLimbs.group.scale.z));
        this.startLuffyGatlingStorm({
          durationSec:aimed!.spec.windup+channelDuration(aimed!.spec),reach,targetDistance:reach,aimedStorm:true,
          far:reach, fan:Math.atan2(aimed!.spec.radius,aimed!.spec.shape==='cone' ? aimed!.spec.range : Math.max(1,horizDistToOpp)),
          formTier:luffyTier,formMode:luffyMode,isAwakened:isGear2Mode,
          fistScaleMultiplier:this.isGear3Active()?6.2:isGear2Mode?1.45:1.2,
          hakiCoated:!this.isPreTimeskipLuffy() && !isGear2Mode,
        });
        this.sound.playRubberSnap();
      } else if (isGear5BajrangUlt) {
        this.triggerLuffyElasticStretch(
          {
            limb: 'rightArm',
            reach: aimed ? horizDistToOpp : 20.5,
            lockedPoint: aimed ? this.castAimPos : undefined,
            startupSec,
            activeSec,
            recoverySec,
            formMode: 'gear5',
            renderedHeight,
            giantScale: 19.5,
            beats: aimed?.spec.channel ? { n: aimed.spec.channel.pulses, every: aimed.spec.channel.interval } : undefined,
            hakiCoated: !this.isPreTimeskipLuffy(),
            flaming: false,
            flameHex: 0xfef08a,
            overheadSlam: true,
            thumbBlowInflate: true,
          },
          4
        );
        this.sound.playRubberSnap();
      } else if (isBoundmanKingKongUlt) {
        this.triggerLuffyElasticStretch(
          {
            limb: 'rightArm',
            reach: aimed ? horizDistToOpp : THREE.MathUtils.clamp(rawDistToOpp + 1.5, 8.5, 19.5),
            lockedPoint: aimed ? this.castAimPos : undefined,
            startupSec,
            activeSec,
            recoverySec,
            formMode: 'boundman',
            renderedHeight,
            giantScale: 16.5,
            hakiCoated: true,
            flaming: false,
            flameHex: 0xdc2626,
            boundmanCompress: true,
            thumbBlowInflate: true,
            diagonalSkySlam: true,
            diagonalDropY: 11.2,
          },
          3
        );
        this.sound.playBoneBalloonInflate();
        this.sound.playRubberSnap();
      } else if (isSnakemanMode && isUlt) {
        // Gear 4 Snakeman Ultimate: King Cobra — long-range multi-bend Python strike!
        this.triggerLuffyElasticStretch(
          {
            limb: 'rightArm',
            reach: aimed ? horizDistToOpp : THREE.MathUtils.clamp(rawDistToOpp, 8.0, 29.0),
            lockedPoint: aimed ? this.castAimPos.clone() : undefined,
            startupSec,
            activeSec,
            recoverySec,
            formMode: 'snakeman',
            renderedHeight,
            giantScale: 3.35,
            hakiCoated: true,
            flaming: false,
            kingCobraCoil: true,
            snakemanBends: rawDistToOpp > 16 ? 5 : rawDistToOpp > 10 ? 4 : 3,
            corkscrew: true,
            onAirPopBend: this.handleSnakemanAirPopBend,
          },
          3
        );
        this.sound.playRubberSnap();
      } else if (rainCenter) {
        this.startRain(rainCenter);
      } else if (isSnakemanBarrageSlot) {
        const targetDist = THREE.MathUtils.clamp(rawDistToOpp, 3.2, 26.5);
        this.startLuffyGatlingStorm({
          durationSec: activeSec,
          reach: Math.max(14.0, targetDist + 2.0),
          formTier: 3,
          isAwakened: false,
          fistScaleMultiplier: skill.type === 'snakeman_hydra_flurry' ? 1.55 : 1.38,
          pattern: 'mamba_zigzag',
          heads: skill.type === 'snakeman_hydra_flurry' ? 2 : 1,
          targetDistance: targetDist,
          hakiCoated: true,
          // In the big battle it strikes everybody in the fan before him.
          fan: this.isMobaHero ? MOBA_HIT_ARC_HALF_ANGLE * 0.9 : 0,
          far: skillReach * 0.92,
          onLand: this.handleSnakemanFist,
        });
        this.sound.playRubberSnap();
      } else if (isSnakemanMode && slot === 'W_I') {
        this.triggerLuffyElasticStretch(
          {
            limb: 'bothArms',
            reach: THREE.MathUtils.clamp(rawDistToOpp, 6.0, 24.5),
            startupSec,
            activeSec,
            recoverySec,
            formMode: 'snakeman',
            renderedHeight,
            giantScale: 1.95,
            hakiCoated: true,
            flaming: false,
            snakemanBends: rawDistToOpp > 14 ? 4 : 3,
            onAirPopBend: this.handleSnakemanAirPopBend,
          },
          3
        );
        this.sound.playRubberSnap();
      } else if (isSnakemanJetCulverinSlot) {
        this.comboStrikeParity = (this.comboStrikeParity + 1) % 2;
        const culverinArm = this.comboStrikeParity === 1 ? 'leftArm' : 'rightArm';
        this.triggerLuffyElasticStretch(
          {
            limb: culverinArm,
            reach: THREE.MathUtils.clamp(rawDistToOpp, 6.0, 28.0),
            startupSec,
            activeSec,
            recoverySec,
            formMode: 'snakeman',
            renderedHeight,
            giantScale: 2.05,
            hakiCoated: true,
            flaming: false,
            snakemanBends: rawDistToOpp > 17 ? 4 : rawDistToOpp > 9 ? 3 : 2,
            corkscrew: slot === 'S_I',
            onAirPopBend: this.handleSnakemanAirPopBend,
          },
          3
        );
        this.sound.playRubberSnap();
      } else if (isLuffyGatlingUlt) {
        this.startLuffyGatlingStorm({
          durationSec: activeSec,
          reach: 16.5,
          formTier: this.isGear3Active() ? 2 : luffyTier,
          isAwakened: isGear2Mode,
          formMode: this.isGear3Active() ? 'gear3' : luffyMode,
          fistScaleMultiplier: this.isGear3Active() ? 6.2 : 3.6,
          hakiCoated: !this.isPreTimeskipLuffy(),
        });
        this.sound.playRubberSnap();
      } else if (isPreTsStormUlt) {
        this.startLuffyGatlingStorm({
          durationSec: activeSec,
          reach: 11.5,
          formTier: luffyTier,
          isAwakened: isGear2Mode,
          fistScaleMultiplier: 1.35,
          pattern: 'storm_spiral',
          hakiCoated: !this.isPreTimeskipLuffy(),
        });
        this.sound.playRubberSnap();
      } else if (isLuffyGatlingEx) {
        const unit = Math.max(.1,this.elasticLimbs.group.scale.z);
        const contact = Math.min(skillReach, Math.max(1.6,rawDistToOpp)) / unit;
        this.startLuffyGatlingStorm({
          durationSec: startupSec + activeSec,
          aimedStorm: true,
          fan: this.isMobaHero ? MOBA_HIT_ARC_HALF_ANGLE * .94 : .38,
          far: skillReach / unit,
          reach: contact, targetDistance: contact,
          formTier: luffyTier,
          isAwakened: isBoundmanMode ? false : isGear2Mode,
          formMode: luffyMode,
          fistScaleMultiplier: isBoundmanMode ? 2.85 : this.isGear3Active() ? 4.4 : 1.0,
          hakiCoated:
            isBoundmanMode || isSnakemanMode
              ? true
              : isGear5Mode
                ? false
                : !this.isPreTimeskipLuffy(),
        });
        this.sound.playRubberSnap();
      } else if (motionStyle === 'thumb_blow_giant' || motionStyle === 'thumb_blow_corkscrew') {
        const colossalScale = this.isGear3Active()
          ? isUlt
            ? 14.5
            : 12.4
          : isUlt
            ? luffyTier === 4
              ? 7.8
              : 7.2
            : isBoundmanMode
              ? 4.8
              : 5.2;
        this.triggerLuffyElasticStretch(
          {
            limb: 'rightArm',
            reach: this.isGear3Active() ? (isUlt ? 15.5 : 13.5) : isUlt ? 10.6 : 9.8,
            startupSec,
            activeSec,
            recoverySec,
            formMode: luffyMode,
            renderedHeight,
            giantScale: colossalScale,
            hakiCoated: isGear5Mode ? isGear5BajrangUlt : !this.isPreTimeskipLuffy(),
            flaming: allowSkillFlame,
            flameHex: skillFlameHex,
            boundmanCompress: isBoundmanMode,
            overheadSlam: isUlt || slot === 'W_U',
            thumbBlowInflate: true,
            corkscrew: motionStyle === 'thumb_blow_corkscrew',
          },
          luffyTier
        );
        this.sound.playRubberSnap();
      } else if (motionStyle === 'giant_leg_axe') {
        const isStraightKick =
          isBoundmanMode ||
          (skill.type === 'stretch_kick_breaker' &&
            !this.isGear3Active() &&
            luffyTier !== 4);
        const axeScale = this.isGear3Active()
          ? 12.2
          : luffyTier === 4
            ? 6.6
            : isBoundmanMode
              ? 3.6
              : luffyTier === 3
                ? 2.85
                : 2.15;
        if (isBoundmanMode) {
          this.velocity.x = _fwd.x * 21;
          this.velocity.z = _fwd.z * 21;
          this.velocity.y = Math.max(this.velocity.y, 8.5);
          this.vfx.spawnSonicCone(skillOrigin, this.facingYaw, 0xdc2626, 1.85, 22);
          this.vfx.spawnShockwave(this.position, 0xef4444, 0.9, 6.2, 0.28);
        }
        this.triggerLuffyElasticStretch(
          {
            limb: isBoundmanMode ? 'bothLegs' : 'rightLeg',
            reach: this.isGear3Active()
              ? 13.5
              : isGear5GigantStomp
                ? 10.5
                : isBoundmanMode
                  ? 11.8
                  : skill.range
                    ? Math.min(10.5, skill.range)
                    : 9.8,
            startupSec,
            activeSec,
            recoverySec,
            formMode: luffyMode,
            renderedHeight,
            giantScale: axeScale,
            hakiCoated: isGear5Mode
              ? false
              : isBoundmanMode ||
                (!this.isPreTimeskipLuffy() &&
                  (luffyTier >= 2 || (this.spec.id as string) === 'luffy_post_ts')),
            flaming: isBoundmanMode ? false : allowSkillFlame,
            flameHex: skillFlameHex,
            boundmanCompress: isBoundmanMode,
            verticalAxeSlam: isBoundmanMode ? false : !isStraightKick,
            thumbBlowInflate: this.isGear3Active() || luffyTier === 4,
          },
          luffyTier
        );
        this.sound.playRubberSnap();
      } else if (isBoundmanMode && motionStyle === 'ground_slam') {
        this.triggerLuffyElasticStretch(
          {
            limb: 'bothArms',
            reach: 11.4,
            startupSec,
            activeSec,
            recoverySec,
            formMode: 'boundman',
            renderedHeight,
            giantScale: 5.2,
            hakiCoated: true,
            flaming: false,
            flameHex: 0xdc2626,
            boundmanCompress: true,
            overheadSlam: true,
            corkscrew: true,
          },
          luffyTier
        );
        this.vfx.spawnShockwave(opponentPos, 0xdc2626, 1.2, 9.8, 0.38);
        this.vfx.spawnHakiLightningBurst(opponentPos, 8, 0xef4444);
        this.cb.onGroundImpact?.(opponentPos, 8.2, 0xdc2626);
        this.sound.playRubberSnap();
      } else if (motionStyle === 'twin_bazooka') {
        const twinScale =
          this.isGear3Active()
            ? 10.8
            : isBoundmanMode
              ? skillPowerCost >= 200
                ? 4.6
                : 4.2
              : skillPowerCost >= 200
                ? 3.2
                : 1.75;
        this.triggerLuffyElasticStretch(
          {
            limb: 'bothArms',
            reach: this.isGear3Active() ? 14.0 : isBoundmanMode ? 11.8 : 9.8,
            startupSec,
            activeSec,
            recoverySec,
            formMode: luffyMode,
            renderedHeight,
            giantScale: twinScale,
            hakiCoated: isGear5Mode
              ? false
              : isBoundmanMode || isSnakemanMode
                ? true
                : !this.isPreTimeskipLuffy() && (luffyTier >= 2 || skillPowerCost >= 200),
            flaming: isBoundmanMode ? false : allowSkillFlame,
            flameHex: skillFlameHex,
            boundmanCompress: isBoundmanMode,
            rearPullBazooka: true,
            thumbBlowInflate: this.isGear3Active() || (!isBoundmanMode && skillPowerCost >= 200),
          },
          luffyTier
        );
        this.sound.playRubberSnap();
      } else if (motionStyle === 'rocket_slingshot') {
        this.triggerLuffyElasticStretch(
          {
            limb: 'bothArms',
            reach: isBoundmanMode ? 10.6 : 9.4,
            startupSec,
            activeSec,
            recoverySec,
            formMode: luffyMode,
            renderedHeight,
            giantScale: isBoundmanMode ? 3.4 : luffyTier === 4 ? 2.2 : 1.35,
            hakiCoated: isGear5Mode ? false : isBoundmanMode || (!this.isPreTimeskipLuffy() && luffyTier === 3),
            flaming: isGear2Mode,
            flameHex: skillFlameHex,
            boundmanCompress: isBoundmanMode,
            rocketSlingshot: true,
          },
          luffyTier
        );
        this.sound.playRubberSnap();
      } else if (motionStyle === 'corkscrew_rifle') {
        const rifleScale = isUlt
          ? 5.6
          : isBoundmanMode
            ? skill.type === 'conqueror_ground_slam' || skillPowerCost >= 200
              ? 5.1
              : 4.8
            : skillPowerCost >= 200
              ? 2.6
              : 1.85;
        this.triggerLuffyElasticStretch(
          {
            limb: 'rightArm',
            reach: isBoundmanMode ? 11.5 : 9.8,
            startupSec,
            activeSec,
            recoverySec,
            formMode: luffyMode,
            renderedHeight,
            giantScale: rifleScale,
            hakiCoated: isGear5Mode ? false : isBoundmanMode || !this.isPreTimeskipLuffy(),
            flaming: isBoundmanMode ? false : allowSkillFlame,
            flameHex: skillFlameHex,
            boundmanCompress: isBoundmanMode,
            snakemanBends: isSnakemanMode ? 2 : 0,
            onAirPopBend: isSnakemanMode ? this.handleSnakemanAirPopBend : undefined,
            corkscrew: !isBoundmanMode,
          },
          luffyTier
        );
        this.sound.playRubberSnap();
      } else if (motionStyle === 'spin_tornado') {
        this.triggerLuffyElasticStretch(
          {
            limb: 'rightLeg',
            reach: isBoundmanMode ? 10.8 : 9.2,
            startupSec,
            activeSec,
            recoverySec,
            formMode: luffyMode,
            renderedHeight,
            giantScale: luffyTier === 4 ? 2.4 : isBoundmanMode ? 3.6 : 1.55,
            hakiCoated: isGear5Mode
              ? false
              : isBoundmanMode ||
                (!this.isPreTimeskipLuffy() &&
                  (luffyTier >= 2 || (this.spec.id as string) === 'luffy_post_ts')),
            flaming: isBoundmanMode ? false : allowSkillFlame,
            flameHex: skillFlameHex,
            boundmanCompress: isBoundmanMode,
            spin360: true,
          },
          luffyTier
        );
        this.sound.playRubberSnap();
      } else if (
        motionStyle === 'sky_meteor_drop' &&
        (this.isGear3Active() || isBoundmanMode || skill.name.toLowerCase().includes('thor elephant'))
      ) {
        if (isBoundmanMode) {
          this.velocity.y = Math.max(this.velocity.y, 16.5);
          this.vfx.spawnHakiLightningBurst(this.position, 9, 0xdc2626);
        }
        this.triggerLuffyElasticStretch(
          {
            limb: 'rightArm',
            reach: isBoundmanMode ? 13.8 : 13.5,
            startupSec,
            activeSec,
            recoverySec,
            formMode: luffyMode,
            renderedHeight,
            giantScale: isBoundmanMode ? 9.2 : 13.8,
            hakiCoated: isGear5Mode ? false : isBoundmanMode || !this.isPreTimeskipLuffy(),
            flaming: false,
            flameHex: isBoundmanMode
              ? 0xdc2626
              : this.isPreTimeskipLuffy()
                ? 0xf8fafc
                : 0x38bdf8,
            boundmanCompress: isBoundmanMode,
            diagonalSkySlam: isBoundmanMode,
            diagonalDropY: isBoundmanMode ? 9.5 : undefined,
            overheadSlam: true,
            thumbBlowInflate: true,
          },
          Math.max(luffyTier, isBoundmanMode ? 3 : 2)
        );
        this.sound.playRubberSnap();
      } else if (isGear5MolePistol) {
        this.triggerLuffyElasticStretch(
          {
            limb: 'rightArm',
            reach: 4.2,
            startupSec,
            activeSec,
            recoverySec,
            formMode: 'gear5',
            renderedHeight,
            giantScale: 2.35,
            hakiCoated: false,
            flaming: false,
            flameHex: 0xfef08a,
            overheadSlam: true,
          },
          4
        );
        this.sound.playRubberSnap();
      } else if (motionStyle !== 'soru_blink' && motionStyle !== 'sky_meteor_drop') {
        this.comboStrikeParity = (this.comboStrikeParity + 1) % 2;
        const skillArm = this.comboStrikeParity === 1 ? 'leftArm' : 'rightArm';
        const isSnakemanUpper = isLuffySnakeman && skill.type === 'anti_air_launcher';
        this.triggerLuffyElasticStretch(
          {
            limb: skillArm,
            reach: this.isGear3Active()
              ? 13.0
              : isSnakemanUpper
                ? 10.2
                : isBoundmanMode
                  ? 11.2
                  : skill.range
                    ? Math.min(9.6, skill.range)
                    : 8.8,
            startupSec,
            activeSec,
            recoverySec,
            formMode: luffyMode,
            renderedHeight,
            giantScale: this.isGear3Active()
              ? 10.8
              : isBoundmanMode
                ? 3.75
                : isSnakemanUpper
                  ? 1.85
                  : 1.35,
            hakiCoated: isGear5Mode
              ? false
              : isBoundmanMode || isSnakemanMode
                ? true
                : !this.isPreTimeskipLuffy() &&
                  (luffyTier >= 2 || skillPowerCost >= 200 || isSnakemanUpper),
            flaming: isBoundmanMode ? false : allowSkillFlame,
            flameHex: skillFlameHex,
            boundmanCompress: isBoundmanMode,
            snakemanBends: isSnakemanMode ? 2 : 0,
            onAirPopBend: isSnakemanMode ? this.handleSnakemanAirPopBend : undefined,
            corkscrew: isSnakemanUpper,
          },
          luffyTier
        );
        this.sound.playRubberSnap();
      }
    }

    const groundSlam =
      isUlt ||
      motionStyle === 'ground_slam' ||
      motionStyle === 'thumb_blow_giant' ||
      motionStyle === 'giant_leg_axe' ||
      motionStyle === 'sky_meteor_drop' ||
      motionStyle === 'overhead_cleave' ||
      skill.type.includes('slam') ||
      skill.type.includes('eruption') ||
      (isLoki && skill.type === 'heavy_breaker') ||
      skill.type.includes('stomp') ||
      skill.type.includes('aoe') ||
      skill.type.includes('shockwave') ||
      skill.type.includes('tremor');

    const baseSkillRange = strikeRange;
    const chainBonusMult = canUiSkillChain ? 1.18 : canJjloUltChain ? 1.14 : 1.0;
    const scaledSkillDmg = Math.round(skill.damage * variant.damageMult * chainBonusMult);
    const computedDamage = isFlurry
      ? Math.max(5, Math.round(scaledSkillDmg / hits))
      : scaledSkillDmg;

    let remoteImpactPos: THREE.Vector3 | undefined;
    if (isGear5MolePistol) {
      _tmpDir.copy(opponentPos).sub(this.position).setY(0);
      const d = _tmpDir.length();
      const maxMoleDist = Math.min(d, 24.0);
      if (d > 0.05) {
        _tmpDir.divideScalar(d);
      } else {
        this.getForwardVector(_tmpDir);
      }
      const actR = getActiveArenaRadius() - 1.2;
      remoteImpactPos = new THREE.Vector3(
        THREE.MathUtils.clamp(this.position.x + _tmpDir.x * maxMoleDist, -actR, actR),
        0,
        THREE.MathUtils.clamp(this.position.z + _tmpDir.z * maxMoleDist, -actR, actR)
      );
      this.vfx.spawnMolePistolFloorEruption(this.position, remoteImpactPos);
    } else if (isGear5BajrangUlt || isBoundmanKingKongUlt) {
      _tmpDir.copy(opponentPos).sub(this.position).setY(0);
      const d = _tmpDir.length();
      const clampedDist = Math.min(d, isBoundmanKingKongUlt ? 20.0 : 26.0);
      if (d > 0.05) {
        _tmpDir.divideScalar(d);
      } else {
        this.getForwardVector(_tmpDir);
      }
      const actR = getActiveArenaRadius() - 1.2;
      remoteImpactPos = new THREE.Vector3(
        THREE.MathUtils.clamp(this.position.x + _tmpDir.x * clampedDist, -actR, actR),
        0,
        THREE.MathUtils.clamp(this.position.z + _tmpDir.z * clampedDist, -actR, actR)
      );
    } else if (rainCenter) {
      remoteImpactPos = rainCenter;
    } else if (isSnakemanRangedZigzag) {
      _tmpDir.copy(opponentPos).sub(this.position).setY(0);
      const d = _tmpDir.length();
      const clampedDist = Math.min(d, skill.range ?? 26.0);
      if (d > 0.05) {
        _tmpDir.divideScalar(d);
      } else {
        this.getForwardVector(_tmpDir);
      }
      const actR = this.isMobaHero ? Infinity : getActiveArenaRadius() - 1.2;
      remoteImpactPos = new THREE.Vector3(
        THREE.MathUtils.clamp(this.position.x + _tmpDir.x * clampedDist, -actR, actR),
        opponentPos.y,
        THREE.MathUtils.clamp(this.position.z + _tmpDir.z * clampedDist, -actR, actR)
      );
    }
    const ultCastId = isUlt ? ++this.ultCastCounter : undefined;

    this.activeAttack = {
      label: skill.name,
      isSkill: !isUlt,
      isUltimate: isUlt,
      skillSlot: slot,
      skillBeat: beat,
      drawn, contact,
      skillSpec: skill,
      motionStyle,
      blinkExecuted: false,
      diveExecuted: false,
      lastSkyRingTime: 0,
      damage: isGear5BajrangUlt ? Math.max(595, computedDamage) : computedDamage,
      breath, range: breath?.range ?? Number((baseSkillRange * variant.rangeMult).toFixed(2)), lane,
      knockback: isLuffyGatlingUlt ? 1.4 : isPreTsStormUlt ? 1.2 : isLuffyGatlingEx ? 0.65 : skill.knockback ?? (isUlt ? 32 : 17),
      launchY: isLuffyGatlingUlt
        ? 0.45
        : isPreTsStormUlt
          ? 2.2
          : isLuffyGatlingEx
            ? 0.25
            : isGear5MolePistol
              ? 12.6
              : isUlt
                ? 12.5
                : motionStyle === 'vertical_split_kick' || motionStyle === 'spin_tornado'
                  ? 12.5
                  : 5.0,
      guardDamage: isUlt && !isPreTsStormUlt ? 100 : skill.guardBreak ? 100 : isLuffyGatlingEx || isPreTsStormUlt ? 8 : 38,
      hakiGain: isUlt ? 0 : isLuffyGatlingEx ? 1 : 10,
      unblockable: isUlt || Boolean(skill.guardBreak),
      guardBreak: isUlt || Boolean(skill.guardBreak),
      superArmor: true,
      burn:
        Boolean(skill.burn) ||
        (this.isSanjiFighter() && this.formIndex >= 1) ||
        this.isKaidoFlameDragonActive() ||
        (this.isKaidoDragonActive() && skill.type.includes('beam')) ||
        (isLuffyGatlingEx && this.isAwakened),
      hakiLightning:
        !this.isPreTimeskipLuffy() &&
        (isUlt ||
          Boolean(skill.hakiLightning) ||
          Boolean(skill.lightning) ||
          this.isKaidoHybridActive() ||
          this.formIndex >= 2),
      groundSlam: groundSlam && !isGear5Kaminari,
      steadyCamera: isGear5Kaminari,
      groundSlamTriggered: false,
      hitstopKey: isUlt && !isLuffyGatlingUlt && !isPreTsStormUlt ? 'ultimate' : isLuffyGatlingEx || isLuffyGatlingUlt || isPreTsStormUlt ? 'light' : 'skill',
      startupSec,
      activeSec,
      recoverySec,
      elapsed: 0,
      hitsRemaining: isGear5Kaminari ? 0 : hits,
      hitInterval: isFlurry ? activeSec / hits : 0.18,
      nextHitTime: isGear5BajrangUlt ? startupSec + 0.22 : startupSec,
      didHitEnemy: false,
      projectileFired: !!breath || isSnakemanSkyRain,
      reflectsProjectiles: Boolean(skill.reflectsProjectiles),
      limbStretch: 'none',
      strikeSide: resolveDefaultStrikeSideForStyle(motionStyle),
      strikeApexVfxFired: false,
      totalHits: hits,
      multiHitVfxTickIndex: 0,
      isGatlingStorm: aimedBarrage || isLuffyGatlingEx || isLuffyGatlingUlt || isPreTsStormUlt,
      gatlingHitIndex: 0,
      gatlingTotalHits: hits,
      disableComboProration: isLuffyGatlingEx || isLuffyGatlingUlt || isPreTsStormUlt,
      remoteImpactPos,
      snakemanHoming: isSnakemanRangedZigzag && !isSnakemanSkyRain && !this.isMobaHero,
      ultCastId,
    };

    this.customUniversal?.playClip(isUlt ? 'ultimate' : 'skill', {
      durationSec: startupSec + activeSec + recoverySec,
      comboStep: this.comboStrikeParity,
      retrigger: true,
      motionStyle: this.activeAttack.motionStyle,
      strikeSide: this.activeAttack.strikeSide,
    });

    const keyTag =
      slot === 'U_neutral'
        ? 'U (EX)'
        : slot === 'W_U'
          ? 'W + U'
          : slot === 'S_U'
            ? 'S + U'
            : slot === 'I_neutral'
              ? 'I (SUPER)'
              : slot === 'W_I'
                ? 'W + I (SUPER)'
                : slot === 'S_I'
                  ? 'S + I'
                  : 'O (ULTIMATE)';
    if (!aimed) this.cb.onLogInput?.(this.slot, beat?.label ?? keyTag, skill.name);
    if (!isUlt) this.beginKitMove(slot, opponentPos, this.armFollowUp(slot, 'cast'));
    return true;
  }

  /** The next step of a chain flows out of the move before it: a dash once it has cut, a leap from its top, a skill after its first blow. */
  private canRecast(): boolean {
    const k = this.kitMove;
    if (k && (k.legs?.length || (k.kind === 'vault' ? k.t < k.T * 0.4 : k.t < k.T * 0.85))) return false;
    if (this.canAct() || this.canHitCancel()) return true;
    const prev = this.activeAttack;
    if (!prev || prev.isUltimate || prev.targeted || (this.state !== 'attack' && this.state !== 'skill')) return false;
    if (prev.follow?.spec.kind === 'guard') return prev.elapsed >= 0.12;
    return prev.elapsed >= (prev.follow ? prev.startupSec + 0.05 : prev.isSkill ? Math.max(0.24, prev.startupSec + 0.06) : prev.startupSec);
  }

  /** Q or E pressed again: the next step of the hero's own chain, towards the mouse. Null while it cannot go out yet. */
  public startChainStep(band: 'Q' | 'E', target: THREE.Vector3, foes: readonly ChainFoe[]): FollowStrike | null {
    const c = this.openChain(band), spec = this.recastReady(band);
    if (!c || !spec || this.hp <= 0 || this.state === 'ko' || this.silenceSec > 0 || !this.canRecast()) return null;
    if (this.rootSec > 0 && chainMoves(spec.kind)) return null;
    const x = this.position.x, z = this.position.z, kind = spec.kind, en = getAppLanguage() === 'en';
    const pointed = this.pointerAim?.() ?? null;
    const nearest = (from: FollowPoint, ok: (f: ChainFoe, d: number) => boolean) => {
      let best: ChainFoe | null = null, least = Infinity;
      for (const f of foes) {
        // Heroes first: a minion has to be much closer to be meant.
        const d = Math.hypot(f.x - from.x, f.z - from.z) + (f.kind === 'hero' ? 0 : f.kind === 'monster' ? 1 : 2.5);
        if (f.kind !== 'tower' && d < least && ok(f, Math.hypot(f.x - x, f.z - z))) {
          best = f;
          least = d;
        }
      }
      return best;
    };
    let hops: ChainFoe[] | undefined;
    if (kind === 'swap' || kind === 'shadow') {
      const foe = nearest(pointed ?? { x, z }, (f, d) => d <= spec.range + 1.5 && (kind === 'shadow' || !pointed || Math.hypot(f.x - pointed.x, f.z - pointed.z) <= 5.5));
      if (foe && kind === 'swap') hops = [foe];
      if (!foe && kind === 'swap') {
        this.emitThrottledStatusText(en ? 'NO FOE IN REACH TO TRADE WITH' : 'CHƯA CÓ ĐỊCH TRONG TẦM ĐỔI CHỖ', '#7dd3fc', 0.86, 900, 'no_swap');
        return null;
      }
      if (foe) target = _chainAim.set(foe.x, 0, foe.z);
    } else if (kind === 'ricochet') {
      hops = [];
      while (hops.length < spec.hits) {
        const from: FollowPoint = hops[hops.length - 1] ?? { x, z };
        const foe = nearest(hops.length || !pointed ? from : pointed, (f) => !hops!.includes(f) && Math.hypot(f.x - from.x, f.z - from.z) <= spec.range + 0.8);
        if (!foe) break;
        hops.push(foe);
      }
    }
    if (spec.atAnchor && c.anchor && Math.hypot(c.anchor.x - x, c.anchor.z - z) > 24) {
      this.emitThrottledStatusText(en ? 'TOO FAR AWAY' : 'QUÁ XA', '#fca5a5', 0.86, 900, 'far_anchor');
      return null;
    }
    const aim = kind === 'return' ? c.home : spec.atAnchor && c.anchor ? c.anchor : hops?.[0] ?? (kind === 'shadow' && target === _chainAim ? _chainAim : pointed)
      ?? this.beginAim(target, spec.range > 0 ? spec.range : 5, false);
    let dx = aim.x - x, dz = aim.z - z;
    const far = Math.hypot(dx, dz);
    if (far < 0.3) {
      dx = Math.sin(this.facingYaw);
      dz = Math.cos(this.facingYaw);
    } else {
      dx /= far;
      dz /= far;
    }
    const face = this.facingYaw;
    if (kind !== 'return' && !(spec.own || kind === 'nova' || kind === 'spin' || kind === 'echo') || kind === 'guard') this.facingYaw = Math.atan2(dx, dz);
    this.castAimOrigin.copy(this.position);
    this.castAimYaw = this.facingYaw;
    let impact: FollowPoint = spec.atAnchor && c.anchor ? { ...c.anchor } : followImpactPoint(spec, this.position, { x: aim.x, z: aim.z });
    const fromY = Math.max(0, this.position.y);
    const go = (to: FollowPoint, T: number, how: KitMoveKind, more: { face?: number; legs?: FollowPoint[] } = {}) => {
      const mx = to.x - x, mz = to.z - z, d = Math.max(0.01, Math.hypot(mx, mz));
      this.kitMove = { dx: mx / d, dz: mz / d, speed: d / T, t: 0, T, kind: how, fromY, ...more };
    };
    let startupSec = strikeTime(kind, 0), every: number | undefined, count = spec.hits, path: FollowPoint[] | undefined;
    switch (kind) {
      case 'dash': {
        const d = Math.max(3.2, Math.min(spec.range, far + 1.4));
        startupSec = strikeTime(kind, d);
        impact = { x: x + dx * d, z: z + dz * d };
        go(impact, startupSec, 'dash');
        break;
      }
      case 'slam':
        go(impact, startupSec, 'vault');
        break;
      case 'return': {
        const d = Math.min(far, 22);
        startupSec = strikeTime(kind, d);
        impact = { x: x + dx * d, z: z + dz * d };
        if (d > 0.4) go(impact, startupSec, c.first.plant === 'double' ? 'blink' : 'dash', { face });
        break;
      }
      case 'shadow': {
        const foe = target === _chainAim ? _chainAim : null, d = foe ? far : Math.min(far, spec.range);
        impact = foe ? { x: foe.x, z: foe.z } : { x: x + dx * d, z: z + dz * d };
        go({ x: impact.x + dx * 1.3, z: impact.z + dz * 1.3 }, startupSec - 0.03, 'dash');
        break;
      }
      case 'swap':
        startupSec = strikeTime(kind, far);
        impact = { x: aim.x, z: aim.z };
        go(impact, startupSec, 'blink');
        break;
      case 'ricochet': {
        const stops = hops!.length ? hops!.map((f) => ({ x: f.x, z: f.z })) : [{ x: x + dx * Math.min(6, spec.range), z: z + dz * Math.min(6, spec.range) }];
        const last = stops[stops.length - 1], before = stops[stops.length - 2] ?? { x, z }, l = Math.hypot(last.x - before.x, last.z - before.z) || 1;
        if (hops!.length) stops[stops.length - 1] = { x: last.x + (last.x - before.x) / l * 1.2, z: last.z + (last.z - before.z) / l * 1.2 };
        impact = { x: last.x, z: last.z };
        every = startupSec;
        count = hops!.length;
        go(stops[0], startupSec, 'dash', { legs: stops.slice(1) });
        break;
      }
      case 'echo':
        path = [...(c.path ?? []), { x, z }];
        impact = { ...c.home };
        break;
      case 'guard':
        count = 0;
        break;
      case 'field':
        if (spec.own) impact = { x, z };
        break;
      case 'reach': case 'cleave': case 'wave':
        this.velocity.x = dx * 6;
        this.velocity.z = dz * 6;
        break;
    }
    const step = c.step;
    c.charges -= 1;
    const next = c.charges > 0 ? undefined : chainStep(c.first, step + 1);
    if (next) {
      c.step = step + 1;
      c.charges = next.charges;
    }
    c.untilMs = Math.max(c.untilMs, performance.now() + CHAIN_HOLD_MS);
    const strike: FollowStrike = { band, step, spec, dirX: dx, dirZ: dz, impactX: impact.x, impactZ: impact.z, fxHits: 0, fromX: x, fromZ: z, startupSec,
      ...(every ? { every } : {}), ...(path ? { path } : {}), ...(hops ? { hops, hopped: 0 } : {}) };
    // What flies or stays is run by the engine; the hero only throws it.
    const thrown = kind === 'hook' || kind === 'boomerang' || kind === 'field';
    this.launchFollow(strike, startupSec, thrown ? 0 : count, every ?? 0.17,
      chainMotion(this.spec.id, band, step, chainMoves(kind)) ?? CHAIN_MOTIONS[HERO_STROKES[this.spec.id][0]][CHAIN_STROKE[kind]]);
    if (kind === 'return' && chainLook(this.spec.id, band, step).strand === 'rubber') this.sound.playRubberSnap();
    return strike;
  }

  /** Puts the hero into an empowered strike. */
  private launchFollow(follow: FollowStrike, startupSec: number, hits: number, hitInterval: number, motionStyle: SkillMotionStyle): void {
    const { spec } = follow, heavy = !!spec.cc && spec.cc !== 'slow' && spec.cc !== 'burn', placed = spec.kind === 'burst' || spec.kind === 'slam';
    const activeSec = Math.max(0.16, (hits - 1) * hitInterval + 0.1), recoverySec = spec.kind === 'guard' ? 0.02 : 0.2;
    this.state = 'attack';
    this.comboChain = [];
    this.lastMoveLabel = getAppLanguage() === 'en' ? spec.en : spec.vi;
    this.activeAttack = {
      label: this.lastMoveLabel, isSkill: false, isUltimate: false, motionStyle,
      strikeSide: resolveDefaultStrikeSideForStyle(motionStyle),
      damage: Math.round(FOLLOW_BASE_DAMAGE * spec.dmg), range: Math.max(spec.range, spec.radius),
      knockback: heavy ? 14 : 4, launchY: spec.cc === 'airborne' ? 7 : 0.5, guardDamage: 18, hakiGain: 6,
      guardBreak: false, unblockable: false, superArmor: spec.kind === 'slam', burn: spec.cc === 'burn', hakiLightning: false,
      groundSlam: false, groundSlamTriggered: true, hitstopKey: heavy ? 'heavy' : 'light',
      startupSec, activeSec, recoverySec, elapsed: 0, hitsRemaining: hits, totalHits: hits,
      hitInterval, nextHitTime: startupSec, didHitEnemy: false, projectileFired: true,
      blinkExecuted: true, diveExecuted: true, reflectsProjectiles: false, limbStretch: 'none',
      follow,
      ...(placed ? { remoteImpactPos: new THREE.Vector3(follow.impactX, 0, follow.impactZ) } : {}),
    };
    // Steps of a chain are begun by ChainStrikes, which also knows what they leave behind.
    if (follow.step === undefined) this.drawFollow(follow, startupSec, hits, hitInterval);
    this.customUniversal?.playClip('attack', {
      durationSec: startupSec + activeSec + recoverySec, comboStep: 2 + (follow.step ?? 0), retrigger: true,
      motionStyle: motionStyle, strikeSide: this.activeAttack.strikeSide,
    });
    this.sound.playHeroSkillCast(resolveHeroAudioArchetype(this.spec.id, motionStyle), 'ex', this.spec.id);
    this.cb.onFloatingText(this.position, this.lastMoveLabel, '#' + spec.color.toString(16).padStart(6, '0'), 0.9,
      getAppLanguage() === 'en' ? 'Empowered strike' : 'Đòn cường hóa');
  }

  /** Left/right click while a follow-up is armed: the hero's own empowered strike. */
  public startFollowUp(target: THREE.Vector3, nearestEnemy: THREE.Vector3 | null): boolean {
    const f = this.follow;
    const spec = this.followReady;
    if (!f || !spec || this.hp <= 0 || this.state === 'ko') return false;
    if (this.rootSec > 0 && (spec.kind === 'slam' || spec.kind === 'shadow')) return false;
    const band = f.band;
    const prev = this.activeAttack;
    const free = this.canAct() || this.canHitCancel() ||
      (!!prev && !prev.isUltimate && !prev.targeted && (this.state === 'attack' || this.state === 'skill') &&
        prev.elapsed >= prev.startupSec + prev.activeSec);
    if (!free) return false;
    f.charges -= 1;
    if (f.charges <= 0) this.follow = null;
    this.followUsedAtMs = performance.now();

    const preferEnemy = (spec.kind === 'shadow' || spec.kind === 'chain') && 'any';
    const aim = this.beginAim(target, spec.range > 0 ? spec.range : 5, preferEnemy);
    let dx = aim.x - this.position.x;
    let dz = aim.z - this.position.z;
    let len = Math.hypot(dx, dz);
    if (len < 0.3) {
      dx = Math.sin(this.facingYaw);
      dz = Math.cos(this.facingYaw);
      len = 1;
    }
    dx /= len;
    dz /= len;
    this.facingYaw = Math.atan2(dx, dz);
    this.castAimOrigin.copy(this.position);
    this.castAimYaw = this.facingYaw;
    let impact = followImpactPoint(spec, this.position, aim);
    const fromX = this.position.x, fromZ = this.position.z;
    let startupSec = 0.11;
    if (spec.kind === 'shadow') {
      // Dash through to the far side of the nearest foe, then turn and strike.
      const foe = nearestEnemy && Math.hypot(nearestEnemy.x - this.position.x, nearestEnemy.z - this.position.z) <= spec.range + 1.5
        ? nearestEnemy : null;
      const tx = foe ? foe.x : impact.x;
      const tz = foe ? foe.z : impact.z;
      const ddx = tx - this.position.x, ddz = tz - this.position.z;
      const dl = Math.max(0.5, Math.hypot(ddx, ddz));
      dx = ddx / dl;
      dz = ddz / dl;
      const T = 0.18;
      this.kitMove = { dx, dz, speed: (dl + 1.3) / T, t: 0, T, kind: 'dash' };
      impact = { x: tx, z: tz };
      startupSec = T + 0.04;
    } else if (spec.kind === 'slam') {
      const T = 0.36;
      const d = Math.hypot(impact.x - this.position.x, impact.z - this.position.z);
      this.kitMove = { dx, dz, speed: d / T, t: 0, T, kind: 'vault' };
      startupSec = T;
    } else if (spec.kind === 'dash') {
      // Cut straight through: the hit line runs from the start to the end of the dash.
      const T = 0.2;
      this.kitMove = { dx, dz, speed: spec.range / T, t: 0, T, kind: 'dash' };
      impact = { x: fromX + dx * spec.range, z: fromZ + dz * spec.range };
      startupSec = T;
    } else if (spec.kind === 'burst') {
      startupSec = 0.22;
    } else if (spec.kind === 'reach' || spec.kind === 'cleave' || spec.kind === 'wave') {
      this.velocity.x = dx * 6;
      this.velocity.z = dz * 6;
    }
    this.launchFollow({ band, spec, dirX: dx, dirZ: dz, impactX: impact.x, impactZ: impact.z, fxHits: 0, fromX, fromZ },
      startupSec, spec.hits, 0.17, CHAIN_MOTIONS[HERO_STROKES[this.spec.id][0]][CHAIN_STROKE[spec.kind]]);
    return true;
  }

  /** The blows of a charged click, one after the other, whether or not they connect. The picture has begun with the click. */
  private tickFollowFx(atk: ActiveAttackData): void {
    const fu = atk.follow;
    if (!fu || fu.step !== undefined || atk.elapsed < atk.startupSec + fu.fxHits * atk.hitInterval || fu.fxHits >= fu.spec.hits) return;
    fu.fxHits += 1;
    if (fu.spec.kind === 'slam') this.cb.onCameraTrauma(0.22);
    if (fu.spec.kind !== 'shadow') return;
    // He has passed his foe and turns round to it.
    fu.dirX = fu.impactX - this.position.x;
    fu.dirZ = fu.impactZ - this.position.z;
    const l = Math.max(0.01, Math.hypot(fu.dirX, fu.dirZ));
    fu.dirX /= l;
    fu.dirZ /= l;
    this.facingYaw = Math.atan2(fu.dirX, fu.dirZ);
  }

  /** Q/E mobility from the hero kit. Only the locally simulated 5v5 hero moves itself. */
  private beginKitMove(slot: SkillSlot, aim: { x: number; z: number }, armed = false): void {
    if (!this.isMobaHero || this.isRemoteControlled || this.rootSec > 0) return;
    // Keep the ranged barrage planted. Its follow-up is armed separately and can still dash.
    if (this.activeAttack?.skillSpec?.type === 'black_mamba_sky_rain') return;
    const move = kitMoveFor(this.spec.id, slot);
    // The dash that opens a chain comes with every combo of the key when the chain is armed, else only with its own.
    if (!move || (move.hunt && !armed && slotVariant(slot) !== kitVia(move))) return;
    if (move.hunt) aim = this.pointerAim?.() ?? aim;
    const prof = KIT_MOVE_PROFILE[move.kind];
    let dx = aim.x - this.position.x;
    let dz = aim.z - this.position.z;
    let len = Math.hypot(dx, dz);
    if (len < 0.5) {
      dx = Math.sin(this.facingYaw);
      dz = Math.cos(this.facingYaw);
      len = 1;
    }
    dx /= len;
    dz /= len;
    // Short aims shorten ground dashes; hops and blinks always travel far enough to clear a wall.
    let dist = move.dist;
    if (move.kind === 'dash' || move.kind === 'phase') dist = Math.max(3, Math.min(move.dist, len + 1.5));
    if (move.kind === 'retreat') {
      dx = -dx;
      dz = -dz;
    }
    this.kitMove = { dx, dz, speed: dist / prof.durationSec, t: 0, T: prof.durationSec, kind: move.kind };
    if (prof.untargetableMs > 0) this.kitPhaseSec = prof.untargetableMs / 1000;
    this.drawStep(move.kind === 'blink' || move.kind === 'phase');
  }
  /** Pushing off, landing, or suddenly being gone. */
  private drawStep(gone: boolean): void {
    if (this.rig.root.visible) this.vfx.heroStep({ id: this.spec.id, form: this.formIndex, snake: this.subMode === 'snakeman', tint: this.outfitTint, at: this.position, yaw: this.facingYaw, gone });
  }

  /** Drives kit movement each frame; returns true while it owns vertical motion. */
  private stepKitMove(dt: number): boolean {
    if (this.kitPhaseSec > 0) this.kitPhaseSec = Math.max(0, this.kitPhaseSec - dt);
    const m = this.kitMove;
    if (!m) return false;
    const hardCc = this.state === 'hitstun' || this.state === 'launched' || this.state === 'knockdown' || this.state === 'ko' || this.rootSec > 0;
    if (hardCc) {
      this.kitMove = null;
      this.kitPhaseSec = 0;
      return false;
    }
    m.t += dt;
    if (m.t >= m.T && m.legs?.length) {
      // On to the next foe without a pause.
      const to = m.legs.shift()!, lx = to.x - this.position.x, lz = to.z - this.position.z, l = Math.max(0.01, Math.hypot(lx, lz));
      Object.assign(m, { dx: lx / l, dz: lz / l, speed: l / m.T, t: m.t - m.T });
    }
    const done = m.t >= m.T;
    this.velocity.x = done ? 0 : m.dx * m.speed;
    this.velocity.z = done ? 0 : m.dz * m.speed;
    this.velocity.y = 0;
    const share = Math.min(1, m.t / m.T);
    this.position.y = Math.max(kitArcY(m.kind, share), (m.fromY ?? 0) * (1 - share * share));
    this.facingYaw = m.face ?? Math.atan2(m.kind === 'retreat' ? -m.dx : m.dx, m.kind === 'retreat' ? -m.dz : m.dz);
    if (done) {
      this.kitMove = null;
      if (m.kind === 'vault' || m.kind === 'blink') this.drawStep(m.kind === 'blink');
    }
    return !done;
  }

  /**
   * Executes Conditional Crisis / Mastery Arts:
   * - `Y_awakened`: Awakened Super (HP <= 35%, 100 Rage)
   * - `P_desperation`: Desperation Art ("ĐƯỜNG CÙNG", HP <= 15%, 0 Rage, 1x per match!)
   * - `F_finisher`: Combo Execution Finisher (Combo >= 20 Hits, 0 Rage)
   */
  public startConditionalSkill(
    id: ConditionalSkillId,
    opponentPos: THREE.Vector3,
    trainingInfiniteRage = false
  ): boolean {
    if (this.silenceSec>0) return false;
    if (!this.canAct() && !this.canHitCancel()) return false;
    const condMap = this.currentForm.conditionalSkills;
    const skill = condMap?.[id];
    if (!skill) return false;

    const check = canUseConditionalSkill(id, {
      rage: this.rage,
      isAwakened: this.isAwakened,
      desperationReady: this.desperationReady,
      desperationUsed: this.desperationUsed,
      comboCount: this.comboHitCount,
      trainingInfiniteRage: trainingInfiniteRage || !usesRageForSkills(this.spec.id),
    });

    if (!check.allowed) {
      const msg =
        id === 'Y_awakened'
          ? check.reason === 'need_1_rage_bar'
            ? 'CẦN 1 NẤC NỘ (100)'
            : 'CẦN THỨC TỈNH (HP ≤ 35%)'
          : id === 'P_desperation'
            ? check.reason === 'already_used'
              ? 'ĐƯỜNG CÙNG ĐÃ DÙNG!'
              : 'CẦN ĐƯỜNG CÙNG (HP ≤ 15%)'
            : 'CẦN COMBO ≥ 20 ĐÒN!';
      this.emitThrottledStatusText(msg, '#f87171', 0.96, 1500, `cond_${id}`);
      return false;
    }

    const usesRage = usesRageForSkills(this.spec.id);
    const condRageCost = usesRage && this.isMobaHero && check.rageCost > 0
      ? Math.max(20, Math.round(check.rageCost * 0.45))
      : usesRage ? check.rageCost : 0;
    if (!usesRage && id === 'Y_awakened' && !trainingInfiniteRage) {
      const energyCost = 35;
      if (this.skillEnergy < energyCost) {
        this.emitThrottledStatusText('THIẾU NĂNG LƯỢNG', '#38bdf8', 0.85, 1500, 'no_energy');
        return false;
      }
      this.skillEnergy -= energyCost;
    }
    if (!trainingInfiniteRage && condRageCost > 0) {
      this.rage = Math.max(0, this.rage - condRageCost);
    }
    if (id === 'P_desperation') {
      this.desperationUsed = true;
      this.desperationReady = false;
    }

    opponentPos = this.beginAim(
      opponentPos,
      mobaAttackReach(skill.range ?? skill.aoeRadius ?? 14)
    );
    this.faceTarget(opponentPos);
    this.getForwardVector(_fwd);

    const motionStyle = classifySkillMotionStyle(
      this.spec.id,
      this.formIndex,
      this.subMode,
      undefined,
      id,
      skill,
      this.currentForm.id
    );

    const isDesp = id === 'P_desperation';
    const isFinisher = id === 'F_finisher';
    const hits = skill.hits ?? (isDesp ? 14 : isFinisher ? 1 : 6);
    const startupSec =
      motionStyle === 'sky_meteor_drop'
        ? isDesp
          ? 0.48
          : 0.46
        : isDesp
          ? 0.36
          : motionStyle === 'thumb_blow_giant'
            ? 0.3
            : 0.16;
    const activeSec = isDesp ? 0.88 : hits > 1 ? 0.58 : 0.3;
    const recoverySec = isDesp ? 0.5 : 0.32;

    if (motionStyle === 'sky_meteor_drop') {
      this.velocity.x = _fwd.x * 12;
      this.velocity.z = _fwd.z * 12;
      this.velocity.y = isDesp ? 24.5 : 22.5;
      this.vfx.spawnSkyWalkRings(
        this.position,
        this.isSanjiFighter() && this.formIndex >= 2 ? 0x38bdf8 : 0xfbbf24
      );
    } else if (motionStyle === 'thunder_bagua_blitz') {
      this.velocity.x = _fwd.x * 32;
      this.velocity.z = _fwd.z * 32;
    } else {
      this.velocity.x = _fwd.x * (isFinisher ? 20 : isDesp ? 12 : 16);
      this.velocity.z = _fwd.z * (isFinisher ? 20 : isDesp ? 12 : 16);
    }

    this.state = isDesp ? 'ultimate' : 'skill';
    this.invulnTimer = isDesp ? 2.2 : 0.68;
    this.lastMoveLabel = skill.name;

    const accent = isDesp ? 0xef4444 : isFinisher ? 0xfacc15 : 0xf97316;
    const accentHex = '#' + accent.toString(16).padStart(6, '0');

    this.vfx.spawnDeluxeSkillBurst(
      this.position,
      this.facingYaw,
      accent,
      0xfef08a,
      isDesp ? 4 : 3
    );

    if (isDesp) {
      this.sound.playUltimateCharge();
      this.cb.onTriggerUltimateCinematic?.(
        this.slot,
        skill.name.toUpperCase(),
        `${this.spec.name} · ĐƯỜNG CÙNG TUYỆT VỌNG (HP ≤ 15%)`,
        '#ef4444'
      );
      this.cb.onBanner(
        skill.name.toUpperCase(),
        `${this.spec.name} — ĐƯỜNG CÙNG (1X MATCH)`,
        '#ef4444'
      );
      this.vfx.spawnEnergyPillar(this.position, 0xef4444, 3.4, 24, 0.95);
      if (this.isPreTimeskipLuffy()) {
        this.vfx.spawnSteamOrNikaClouds(this.position, 14, 0xffe4e6, 4.6);
      } else {
        this.vfx.spawnHakiLightningBurst(this.position, 12, 0xef4444);
      }
      if ((this.spec.id as string) === 'loki_elbaf') {
        if (this.formIndex >= 2) {
          this.vfx.spawnNidhoggrRagnarokBreath(
            _tmpOrigin.copy(this.position).setY(this.position.y + 3.4),
            opponentPos,
            this.facingYaw,
            true
          );
        } else {
          this.vfx.spawnLokiYggdrasilSlam(opponentPos, 15.0, 0xef4444, 0xfacc15, true);
        }
      } else if (this.isSwordFighter()) {
        this.vfx.spawnHundredSlashFreeze(opponentPos, 0xef4444);
      } else if (this.isSanjiFighter() || (this.spec.id as string) === 'enel_god') {
        this.vfx.spawnLightningCage(opponentPos, 0x38bdf8);
      } else if ((this.spec.id as string) === 'kaido') {
        this.cb.onTriggerTsunami?.(3.0);
      }
    } else {
      this.sound.playFinisherBoom();
      this.vfx.spawnEnergyPillar(this.position, accent, 2.2, 17, 0.55);
      this.cb.onFloatingText(
        this.position,
        isFinisher
          ? `KẾT LIỄU COMBO · ${skill.name.toUpperCase()}!`
          : `SIÊU CHIÊU THỨC TỈNH · ${skill.name.toUpperCase()}!`,
        accentHex,
        1.25
      );
    }

    if (this.elasticLimbs) {
      const condProfile = this.getFormSyncProfile();
      const luffyTier = this.getLuffyVisualFormTier();
      const luffyMode = condProfile.luffyFormMode ?? 'base';
      const renderedHeight = this.getRenderedWorldHeight();
      const isGear5Mode = luffyMode === 'gear5';
      const isSnakemanMode = luffyMode === 'snakeman';
      const isBoundmanMode = luffyMode === 'boundman';
      if (motionStyle === 'thumb_blow_giant') {
        this.sound.playBoneBalloonInflate();
        this.triggerLuffyElasticStretch(
          {
            limb: 'rightArm',
            reach: 10.2,
            startupSec,
            activeSec,
            recoverySec,
            formMode: luffyMode,
            renderedHeight,
            giantScale: 6.2,
            hakiCoated: isGear5Mode ? isDesp : !this.isPreTimeskipLuffy(),
            flaming: luffyMode === 'gear2',
            flameHex: luffyMode === 'gear2' ? 0xff6b8b : condProfile.trailPrimaryHex,
            boundmanCompress: isBoundmanMode,
            overheadSlam: true,
            thumbBlowInflate: true,
          },
          luffyTier
        );
      } else {
        this.triggerLuffyElasticStretch(
          {
            limb: isSnakemanMode ? 'rightArm' : 'bothArms',
            reach: 10.2,
            startupSec,
            activeSec,
            recoverySec,
            formMode: luffyMode,
            renderedHeight,
            giantScale: isSnakemanMode ? 2.8 : isBoundmanMode ? (isFinisher ? 5.2 : 4.1) : isFinisher ? 5.2 : 2.8,
            hakiCoated: isGear5Mode ? false : !this.isPreTimeskipLuffy(),
            flaming: luffyMode === 'gear2',
            flameHex: isDesp ? 0xef4444 : luffyMode === 'gear2' ? 0xff6b8b : condProfile.trailPrimaryHex,
            boundmanCompress: isBoundmanMode,
            snakemanBends: isSnakemanMode ? 3 : 0,
            kingCobraCoil: isSnakemanMode && isDesp,
            onAirPopBend: isSnakemanMode ? this.handleSnakemanAirPopBend : undefined,
            spin360: isDesp,
            rearPullBazooka: isFinisher,
          },
          luffyTier
        );
      }
      this.sound.playRubberSnap();
    }

    this.activeAttack = {
      label: skill.name,
      isSkill: !isDesp,
      isUltimate: isDesp || isFinisher,
      skillSpec: skill,
      motionStyle,
      blinkExecuted: false,
      diveExecuted: false,
      lastSkyRingTime: 0,
      damage: hits > 1 ? Math.max(8, Math.round(skill.damage / hits)) : skill.damage,
      range: skill.aoeRadius ?? skill.range ?? 9.8,
      knockback: skill.knockback ?? 28,
      launchY: isDesp ? 13.5 : 8.5,
      guardDamage: 100,
      hakiGain: 0,
      unblockable: true,
      guardBreak: true,
      superArmor: true,
      burn: !this.isPreTimeskipLuffy() || this.isGear2Active(),
      hakiLightning: !this.isPreTimeskipLuffy(),
      groundSlam: true,
      groundSlamTriggered: false,
      hitstopKey: isDesp || isFinisher ? 'ultimate' : 'skill',
      startupSec,
      activeSec,
      recoverySec,
      elapsed: 0,
      hitsRemaining: hits,
      hitInterval: hits > 1 ? activeSec / hits : 0.2,
      nextHitTime: startupSec,
      didHitEnemy: false,
      projectileFired: false,
      reflectsProjectiles: false,
      limbStretch: 'none',
      strikeSide: resolveDefaultStrikeSideForStyle(motionStyle),
      strikeApexVfxFired: false,
      totalHits: hits,
      multiHitVfxTickIndex: 0,
      disableComboProration: true,
    };

    this.customUniversal?.playClip(isDesp || isFinisher ? 'ultimate' : 'skill', {
      durationSec: startupSec + activeSec + recoverySec,
      comboStep: 0,
      retrigger: true,
      motionStyle: this.activeAttack.motionStyle,
      strikeSide: this.activeAttack.strikeSide,
    });

    const keyLabel =
      id === 'Y_awakened'
        ? 'Y (AWAKEN)'
        : id === 'P_desperation'
          ? 'P (DESPERATION)'
          : 'F (FINISHER)';
    this.cb.onLogInput?.(this.slot, keyLabel, skill.name);
    return true;
  }

  private drawKaminariWindup(vfx: VFXManager, target: THREE.Vector3, startup: number, windupOnly = true): number {
    const height = this.getRenderedWorldHeight();
    return vfx.castMove({
      id: this.spec.id, form: this.formIndex, slot: 'WE', kaminariWindup: windupOnly,
      at: this.feet, to: target, height, startup, active: .3,
      tier: 3, tint: this.outfitTint, size: this.isMobaHero ? 1.55 : 1.25,
      hand: () => this.activeAttack ? this.sampleStrikeSource(this.activeAttack, this.facingYaw, height) : null,
    }) ? Math.max(2.8, Math.hypot(target.x - this.position.x, target.z - this.position.z)) : 0;
  }

  private throwKaminari(atk: ActiveAttackData): void {
    atk.projectileFired = true;
    const target = this.castAimPos;
    const height = this.getRenderedWorldHeight();
    _tmpSkyOrigin.copy(this.sampleStrikeSource(atk, this.castAimYaw, height));
    const floor = this.vfx.floorAt?.(target.x, target.z) ?? 0;
    _tmpDownDir.set(target.x, Math.max(floor, target.y) + 1.1, target.z).sub(_tmpSkyOrigin);
    const distance = _tmpDownDir.length();
    if (distance < .1) return;
    this.projectiles.spawn({
      kind: 'lightning_bolt', kaminari: true, ownerSlot: this.slot,
      sourceSlot: atk.skillSlot ?? 'skill_U', origin: _tmpSkyOrigin,
      direction: _tmpDownDir.multiplyScalar(1 / distance), speed: 38,
      maxLife: (distance + .6) / 38, radius: .95, damage: atk.damage,
      knockback: atk.knockback, guardBreak: atk.guardBreak, hakiLightning: true,
      color: 0x2775ff, secondaryColor: 0x8ceaff,
    });
    this.sound.playHakiClash();
  }

  public fireSkillProjectileIfNeeded(opponentPos: THREE.Vector3): void {
    const atk = this.activeAttack;
    if (!atk || atk.projectileFired || !atk.skillSpec) return;

    const cid = this.spec.id as string;
    const type = atk.skillSpec.type;
    const vfx = atk.drawn ? NO_VFX : this.vfx;

    if (this.isLuffyFighter()) {
      // Canon One Piece rule: Luffy fights with stretching rubber limbs (3D elasticLimbs),
      // NEVER detached fireballs/lasers! Only Gear 5 `Kaminari` throws a grabbed sky lightning bolt.
      const isCanonG5LightningThrow =
        this.isGear5Active() && type.includes('throw_lightning');
      if (!isCanonG5LightningThrow) return;
    }

    if (
      this.isSanjiFighter() ||
      cid === 'chopper_pre_ts' ||
      cid === 'chopper_monster' ||
      cid === 'garp_fist'
    ) {
      // Canon One Piece rule: Sanji (Black Leg/Diable/Ifrit), Chopper (Zoan melee), and Garp (pure Haki brawler)
      // strike physically at close-mid range rather than shooting detached beams or sword crescents.
      return;
    }

    const isSmokerWhiteSnake =
      cid === 'smoker_white' && type.includes('python_homing');

    const isProjectileSkill =
      isSmokerWhiteSnake ||
      type.includes('wave') ||
      type.includes('beam') ||
      type.includes('cannon') ||
      type.includes('throw_lightning') ||
      type.includes('wind_blades') ||
      type.includes('wind_scythes') ||
      type.includes('tornado') ||
      type.includes('crescent') ||
      type.includes('green_arc') ||
      type.includes('dragon_slash') ||
      type.includes('grill_cross') ||
      type.includes('fire_kick_rain') ||
      type.includes('red_hawk');

    if (!isProjectileSkill) return;

    atk.projectileFired = true;
    _tmpOrigin.copy(this.position).setY(this.position.y + 1.95);
    _tmpDir.copy(opponentPos).sub(this.position);
    // Dragon Damnation is released at the top of the leap. Aim from the
    // actual launch height at the same torso centre used by projectile hits.
    _tmpDir.y = this.isZoroWE(atk.skillSlot)
      ? opponentPos.y + 1.8 - _tmpOrigin.y
      : Math.max(-0.35, (opponentPos.y + 1.4 - _tmpOrigin.y) * 0.18);
    if (_tmpDir.lengthSq() < 0.01) this.getForwardVector(_tmpDir);
    _tmpDir.normalize();

    const accent = this.getFormAccentHex();
    const scaledDmg = Math.round(
      atk.skillSpec.damage *
        // 3v3: server là nơi duy nhất cộng sức mạnh theo dạng (MOBA_FORM_BONUS).
        (this.isMobaHero ? this.spec.forms[0] : this.currentForm).multipliers.damage *
        0.72
    );

    // 1. Smoker Canon Homing White Snake Smoke Serpent
    if (isSmokerWhiteSnake) {
      this.projectiles.spawn({
        sourceSlot: atk.skillSlot,
        ownerSlot: this.slot,
        kind: 'python_homing',
        origin: _tmpOrigin,
        direction: _tmpDir,
        speed: 28,
        radius: 1.55,
        damage: scaledDmg,
        knockback: 20,
        color: 0xe2e8f0,
        homingBends: 3,
        hakiLightning: this.formIndex >= 1,
      });
      return;
    }

    // 2. Loki Ragnir Spinning Hammer / Golden-Crimson Spear Throw & Gear 5 Kaminari Thunder Spear!
    if (type.includes('throw_lightning')) {
      if ((this.spec.id as string) === 'loki_elbaf') {
        const standH = this.getRenderedWorldHeight();
        const isSpearMode = this.formIndex >= 1;
        _tmpSkyOrigin.set(
          this.position.x + _tmpDir.x * 1.6,
          this.position.y + standH * 0.62,
          this.position.z + _tmpDir.z * 1.6
        );
        _tmpDownDir
          .set(opponentPos.x, opponentPos.y + 1.15, opponentPos.z)
          .sub(_tmpSkyOrigin)
          .normalize();
        vfx.spawnLokiRagnirHammerThrow(
          _tmpSkyOrigin,
          opponentPos,
          accent,
          0xfacc15,
          isSpearMode
        );
        this.sound.playHakiClash();
        this.projectiles.spawn({
          sourceSlot: atk.skillSlot,
          ownerSlot: this.slot,
          kind: 'lightning_bolt',
          origin: _tmpSkyOrigin,
          direction: _tmpDownDir,
          speed: isSpearMode ? 40 : 35,
          maxLife: 1.4,
          radius: isSpearMode ? 2.55 : 2.3,
          damage: scaledDmg,
          knockback: isSpearMode ? 30 : 25,
          color: accent,
          secondaryColor: 0xfacc15,
          guardBreak: true,
          hakiLightning: true,
        });
        return;
      }
      const isG5Kaminari = type === 'gear5_kaminari_throw_lightning' || this.isGear5Active();
      _tmpSkyOrigin.copy(_tmpOrigin).setY(Math.max(this.position.y + 2.6, isG5Kaminari ? 6.5 : 5.2));
      _tmpDownDir
        .set(opponentPos.x, opponentPos.y + 1.0, opponentPos.z)
        .sub(_tmpSkyOrigin)
        .normalize();
      this.projectiles.spawn({
        sourceSlot: atk.skillSlot,
        ownerSlot: this.slot,
        kind: 'lightning_bolt',
        origin: _tmpSkyOrigin,
        direction: _tmpDownDir,
        speed: isG5Kaminari ? 38 : 34,
        maxLife: isG5Kaminari ? 1.45 : 1.3,
        radius: isG5Kaminari ? 2.45 : 2.1,
        damage: scaledDmg,
        knockback: 24,
        color: isG5Kaminari ? 0x0ea5e9 : 0x38bdf8,
        secondaryColor: isG5Kaminari ? 0x38bdf8 : 0xe0f2fe,
        guardBreak: true,
        hakiLightning: true,
      });
      return;
    }

    // 3. Loki Form 3 Níðhöggr Abyssal Breath & Kaido Continuous Bolo Breath Dragon Laser!
    if ((this.spec.id as string) === 'loki_elbaf' && (type.includes('beam') || type.includes('breath'))) {
      const standH = this.getRenderedWorldHeight();
      _tmpJawOrigin
        .copy(this.position)
        .addScaledVector(_tmpDir, this.formIndex >= 3 ? 2.6 : 2.2)
        .setY(this.position.y + Math.min(6.8, standH * 0.62));
      const distFromBody = Math.max(
        4.5,
        Math.hypot(opponentPos.x - this.position.x, opponentPos.z - this.position.z)
      );
      _tmpDownDir.set(_tmpDir.x, 0, _tmpDir.z);
      if (_tmpDownDir.lengthSq() < 0.01) this.getForwardVector(_tmpDownDir);
      _tmpDownDir.normalize();
      _tmpDownDir.y = THREE.MathUtils.clamp(
        (opponentPos.y + 1.6 - _tmpJawOrigin.y) / distFromBody,
        -0.45,
        0.35
      );
      _tmpDownDir.normalize();
      this.sound.playFireWhoosh();
      vfx.spawnNidhoggrRagnarokBreath(_tmpJawOrigin, opponentPos, this.facingYaw, false);
      this.projectiles.spawn({
        sourceSlot: atk.skillSlot,
        ownerSlot: this.slot,
        kind: 'mouth_beam',
        origin: _tmpJawOrigin,
        direction: _tmpDownDir,
        speed: 32,
        radius: 2.75,
        damage: scaledDmg,
        knockback: 32,
        color: 0x7e22ce,
        secondaryColor: 0xfacc15,
        burn: true,
        guardBreak: true,
        hakiLightning: true,
      });
      return;
    }
    if ((this.spec.id as string) === 'kaido' && (type.includes('beam') || type.includes('breath'))) {
      const isTallDragon = this.isKaidoDragonActive() || this.isKaidoFlameDragonActive();
      const standH = this.getRenderedWorldHeight();
      _tmpJawOrigin
        .copy(this.position)
        .addScaledVector(_tmpDir, isTallDragon ? 2.8 : 1.5)
        .setY(this.position.y + (isTallDragon ? Math.min(6.2, standH * 0.65) : 2.5));
      const distFromBody = Math.max(
        4.5,
        Math.hypot(opponentPos.x - this.position.x, opponentPos.z - this.position.z)
      );
      _tmpDownDir.set(_tmpDir.x, 0, _tmpDir.z);
      if (_tmpDownDir.lengthSq() < 0.01) this.getForwardVector(_tmpDownDir);
      _tmpDownDir.normalize();
      _tmpDownDir.y = THREE.MathUtils.clamp(
        (opponentPos.y + 1.6 - _tmpJawOrigin.y) / distFromBody,
        -0.45,
        0.35
      );
      _tmpDownDir.normalize();
      this.sound.playFireWhoosh();
      if (isTallDragon) {
        const isFlame = this.isKaidoFlameDragonActive();
        this.cb.onCameraTrauma(isFlame ? 0.68 : 0.55);
        if (isFlame) {
          vfx.spawn3DLightningArcs(_tmpJawOrigin, 7, 0xa855f7, 1.55);
          vfx.spawnSpiralFireTunnel(_tmpJawOrigin, this.facingYaw, 0xff4500, 8);
        }
        this.projectiles.spawn({
          sourceSlot: atk.skillSlot,
          ownerSlot: this.slot,
          kind: 'bolo_breath_beam',
          origin: _tmpJawOrigin,
          direction: _tmpDownDir,
          range: isFlame ? 58 : 40,
          duration: isFlame ? 1.12 : 0.92,
          radius: isFlame ? 4.8 : 2.85,
          tickInterval: 0.16,
          damage: Math.max(24, Math.round(scaledDmg * 0.34)),
          knockback: 22,
          color: isFlame ? 0xff4500 : 0xff5500,
          secondaryColor: 0xfef08a,
          lightningColor: isFlame ? 0xa855f7 : undefined,
          beamScale: isFlame ? 1.38 : 1.0,
          burn: true,
          guardBreak: true,
          hakiLightning: true,
          isUltimateProjectile: false,
          aoeSplashRadius: isFlame ? 14.0 : 8.5,
        });
      } else {
        this.projectiles.spawn({
          sourceSlot: atk.skillSlot,
          ownerSlot: this.slot,
          kind: 'mouth_beam',
          origin: _tmpJawOrigin,
          direction: _tmpDir,
          speed: 28,
          radius: this.isKaidoHybridActive() ? 2.15 : 1.95,
          damage: scaledDmg,
          knockback: 24,
          color: 0xf97316,
          burn: true,
          guardBreak: true,
          hakiLightning: this.isKaidoHybridActive(),
        });
      }
      return;
    }

    // 4. Kaido / Zoro Demolition Gust (Kaifu) — Horizontal Fan of 4 Curved Wind Scythes!
    if (type.includes('wind_blades') || type.includes('wind_scythes')) {
      for (let i = 0; i < 4; i++) {
        const spread = (i - 1.5) * 0.22;
        _tmpShotDir.copy(_tmpDir).applyAxisAngle(_axisY, spread);
        this.projectiles.spawn({
          sourceSlot: atk.skillSlot,
          ownerSlot: this.slot,
          kind: 'wind_scythe',
          origin: _tmpOrigin,
          direction: _tmpShotDir,
          speed: 27,
          radius: 1.75,
          damage: Math.round(scaledDmg * 0.42),
          knockback: 16,
          color: 0x38bdf8,
        });
      }
      return;
    }

    // 5. Zoro / Fujitora / Katakuri / Magellan Coiled 3D Dragon/Wave Slash
    if (
      (((this.spec.id as string) === 'zoro' || (this.spec.id as string) === 'zoro_pre_ts') &&
        (type.includes('dragon_slash') || (this.formIndex === 2 && type.includes('crescent')))) ||
      type.includes('dragon_slash')
    ) {
      const slash=this.projectiles.spawn({
        sourceSlot: atk.skillSlot,
        ownerSlot: this.slot,
        kind: 'dragon_slash',
        origin: _tmpOrigin,
        direction: _tmpDir,
        speed: 27,
        radius: 2.25,
        damage: scaledDmg,
        knockback: 22,
        color: (this.spec.id as string) === 'zoro' || (this.spec.id as string) === 'zoro_pre_ts' ? 0x22c55e : accent,
        burn: Boolean(atk.skillSpec.burn),
        guardBreak: true,
        hakiLightning: true,
      });
      if (this.isZoroWE(atk.skillSlot)) slash.dragonStrike=atk;
      return;
    }

    // 6. Santoryu Rashomon / Sanji & Ace Cross-Slash Fire Wave
    if (type.includes('double_crescent') || type.includes('grill_cross')) {
      this.projectiles.spawn({
        sourceSlot: atk.skillSlot,
        ownerSlot: this.slot,
        kind: 'cross_slash',
        origin: _tmpOrigin,
        direction: _tmpDir,
        speed: 26,
        radius: 1.9,
        damage: scaledDmg,
        knockback: 18,
        color: this.isSanjiFighter() || (this.spec.id as string) === 'ace_flame' ? 0xf97316 : accent,
        burn: this.isSanjiFighter() || Boolean(atk.skillSpec.burn),
        guardBreak: true,
      });
      return;
    }

    // 7. Canon Elemental / Weapon Volleys & Shockwave Cannons (Ace Higan/Hiken, Usopp Kabuto, Franky Coup de Vent, Sengoku Golden Palm, Magellan Chloro Ball, Blackbeard Liberation)
    if (type.includes('fire_kick_rain') || type.includes('red_hawk') || type.includes('cannon')) {
      const volley = type.includes('fire_kick_rain') ? 4 : 1;
      const beamColor =
        cid === 'sengoku_buddha'
          ? 0xfacc15
          : cid === 'blackbeard_dark'
            ? 0x7e22ce
            : cid === 'magellan_venom'
              ? 0x9333ea
              : (cid === 'franky_cyborg' || cid === 'franky_pre_ts') && type.includes('cannon')
                ? 0x38bdf8
                : cid === 'kaido'
                  ? 0xdc2626
                  : 0xf97316;
      const beamBurn =
        cid === 'sengoku_buddha' ||
        cid === 'blackbeard_dark' ||
        ((cid === 'franky_cyborg' || cid === 'franky_pre_ts') && type.includes('cannon'))
          ? false
          : !type.includes('cannon') || Boolean(atk.skillSpec.burn);
      for (let i = 0; i < volley; i++) {
        const spread = (i - (volley - 1) / 2) * 0.2;
        _tmpShotDir.copy(_tmpDir).applyAxisAngle(_axisY, spread);
        this.projectiles.spawn({
          sourceSlot: atk.skillSlot,
          ownerSlot: this.slot,
          kind: 'fire_beam',
          origin: _tmpOrigin,
          direction: _tmpShotDir,
          speed: 28,
          radius: 1.65,
          damage: Math.round(scaledDmg / (volley > 1 ? 2.1 : 1)),
          knockback: 18,
          color: beamColor,
          burn: beamBurn,
          guardBreak: true,
        });
      }
      return;
    }

    // 8. Spinning 3D Cyclone Tornado (Zoro Tatsumaki / Kaido Dragon Twister)
    if (type.includes('tornado')) {
      this.projectiles.spawn({
        sourceSlot: atk.skillSlot,
        ownerSlot: this.slot,
        kind: 'tornado',
        origin: this.position,
        direction: _tmpDir,
        speed: 14.5,
        radius: 2.75,
        damage: scaledDmg,
        knockback: 19,
        color: accent,
        hakiLightning: this.formIndex >= 2,
      });
      return;
    }

    // 9. Multi-Arc Crescent Waves (360 Pound Phoenix, Asura Ichibugin, Bird Dance)
    const multi =
      type.includes('triple') || (this.spec.id === 'zoro' && this.formIndex === 1) ? 3 : 1;
    for (let i = 0; i < multi; i++) {
      const spread = (i - (multi - 1) / 2) * 0.26;
      _tmpShotDir.copy(_tmpDir).applyAxisAngle(_axisY, spread);
      this.projectiles.spawn({
        sourceSlot: atk.skillSlot,
        ownerSlot: this.slot,
        kind: 'crescent_slash',
        origin: _tmpOrigin,
        direction: _tmpShotDir,
        speed: 25,
        radius: this.formIndex >= 2 ? 2.1 : 1.55,
        damage: Math.round(scaledDmg / (multi > 1 ? 1.8 : 1)),
        knockback: 15,
        color: accent,
        hakiLightning: this.formIndex >= 2,
      });
    }
  }

  /**
   * Spawns canonical long-range & sky-to-earth 3D Ultimate waves, lasers, volleys, tornadoes, and cosmic meteors
   * across the entire 42-hero roster (`'sovereign_slash'`, `'maser_laser'`, `'colossal_meteor'`, etc.)!
   */
  public fireUltimateProjectileIfNeeded(opponentPos: THREE.Vector3): void {
    const atk = this.activeAttack;
    if (!atk || !atk.isUltimate || atk.projectileFired || !atk.skillSpec) return;

    const cid = this.spec.id as string;
    const vfx = atk.drawn ? NO_VFX : this.vfx;
    if (
      this.isLuffyFighter() ||
      this.isSanjiFighter() ||
      cid === 'chopper_pre_ts' ||
      cid === 'chopper_monster'
    ) {
      // Canon One Piece rule: Luffy (elastic fists / Bajrang sky drop), Sanji (blazing kick flurries),
      // and Chopper (Zoan melee) resolve Ultimates through physical/elastic impact, NOT detached beam/sword projectiles!
      return;
    }
    const castId = atk.ultCastId ?? 0;
    const baseUltDmg = atk.skillSpec.damage;
    const accent = this.getFormAccentHex();
    const standH = this.getRenderedWorldHeight();

    _tmpOrigin.copy(this.position).setY(this.position.y + Math.min(3.6, standH * 0.56));
    _tmpDir.copy(opponentPos).sub(this.position);
    _tmpDir.y = Math.max(-0.22, (opponentPos.y + 1.35 - _tmpOrigin.y) * 0.14);
    if (_tmpDir.lengthSq() < 0.01) this.getForwardVector(_tmpDir);
    _tmpDir.normalize();
    const aimYaw = Math.atan2(_tmpDir.x, _tmpDir.z);

    // 1. Awakened Big Mom (Form 1) — Uy Quốc Bá Hải: Misery Hồng Liên Đại Trảm!
    // Colossal 9m-wide Sovereign Slash (50m+) + 2 flanking Prometheus & Zeus projectiles + 20.5m Soul Queen Cataclysm!
    if (cid === 'bigmom_soul' && this.formIndex >= 1) {
      atk.projectileFired = true;
      this.sound.playSwordSlash();
      this.sound.playFireWhoosh();
      vfx.spawnBigMomAwakenedSovereignCataclysm(this.position, opponentPos, aimYaw);
      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'sovereign_slash',
        origin: _tmpOrigin,
        direction: _tmpDir,
        speed: 35,
        maxLife: 1.55,
        radius: 4.6,
        damage: baseUltDmg,
        knockback: 36,
        color: 0xec4899,
        secondaryColor: 0xfacc15,
        burn: true,
        guardBreak: true,
        hakiLightning: true,
        isUltimateProjectile: true,
        ultCastId: castId,
      });
      const bmPosScale = 1 + (Math.max(1, this.getEffectiveFormScale()) - 1) * 0.62;
      const sinY = Math.sin(this.facingYaw);
      const cosY = Math.cos(this.facingYaw);

      // Right shoulder (+X local): Blazing Prometheus Solar Fireball
      const promLocalX = 1.65 * bmPosScale;
      const promLocalZ = 0.78;
      _tmpImpact.set(
        this.position.x + promLocalX * cosY + promLocalZ * sinY,
        this.position.y + 4.12 * bmPosScale,
        this.position.z - promLocalX * sinY + promLocalZ * cosY
      );
      vfx.spawnFireExplosion(_tmpImpact, 0xf97316, 1.55);
      _tmpShotDir.copy(opponentPos).sub(_tmpImpact);
      _tmpShotDir.y = Math.max(-0.32, (opponentPos.y + 1.35 - _tmpImpact.y) * 0.14);
      if (_tmpShotDir.lengthSq() < 0.01) {
        _tmpShotDir.copy(_tmpDir).applyAxisAngle(_axisY, -0.18);
      } else {
        _tmpShotDir.normalize();
      }
      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'fire_beam',
        origin: _tmpImpact,
        direction: _tmpShotDir,
        speed: 34,
        maxLife: 1.52,
        radius: 2.35,
        damage: Math.round(baseUltDmg * 0.45),
        knockback: 28,
        color: 0xf97316,
        secondaryColor: 0xfef08a,
        burn: true,
        guardBreak: true,
        isUltimateProjectile: true,
        ultCastId: castId,
      });

      // Left shoulder (-X local): Crackling Zeus / Hera Violet-Gold Thunder-Lance
      const zeusLocalX = -1.65 * bmPosScale;
      const zeusLocalZ = 0.72;
      _tmpImpact.set(
        this.position.x + zeusLocalX * cosY + zeusLocalZ * sinY,
        this.position.y + 4.18 * bmPosScale,
        this.position.z - zeusLocalX * sinY + zeusLocalZ * cosY
      );
      vfx.spawn3DLightningArcs(_tmpImpact, 8, 0xe879f9, 1.65);
      _tmpShotDir.copy(opponentPos).sub(_tmpImpact);
      _tmpShotDir.y = Math.max(-0.32, (opponentPos.y + 1.35 - _tmpImpact.y) * 0.14);
      if (_tmpShotDir.lengthSq() < 0.01) {
        _tmpShotDir.copy(_tmpDir).applyAxisAngle(_axisY, 0.18);
      } else {
        _tmpShotDir.normalize();
      }
      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'lightning_bolt',
        origin: _tmpImpact,
        direction: _tmpShotDir,
        speed: 35,
        maxLife: 1.52,
        radius: 2.35,
        damage: Math.round(baseUltDmg * 0.45),
        knockback: 28,
        color: 0xe879f9,
        secondaryColor: 0xfacc15,
        guardBreak: true,
        hakiLightning: true,
        isUltimateProjectile: true,
        ultCastId: castId,
      });
      return;
    }

    // The aimed sword cut resolves once through the ultimate hit zone.
    if (cid === 'bigmom_soul') {
      atk.projectileFired = true;
      this.sound.playSwordSlash();
      return;
    }

    // 3. Long-Range Giant Conqueror Sword Slashes ('sovereign_slash', 48m-54m cross-arena)
    if (
      cid === 'shanks_crimson' ||
      cid === 'roger_king' ||
      cid === 'zoro' ||
      cid === 'zoro_pre_ts' ||
      cid === 'rayleigh_dark' ||
      cid === 'law_surgeon' ||
      (cid === 'fujitora_gravity' && this.formIndex === 0) ||
      cid === 'brook_soul' ||
      cid === 'brook_pre_ts' ||
      (cid === 'loki_elbaf' && this.formIndex <= 1) ||
      cid === 'mihawk_hawk' ||
      cid === 'yamato_frost'
    ) {
      atk.projectileFired = true;
      this.sound.playSwordSlash();
      let col = accent;
      let sec = 0xfef08a;
      let burn = Boolean(atk.skillSpec.burn);
      if (cid === 'shanks_crimson') {
        col = 0xdc2626;
        sec = 0xfef08a;
        vfx.spawnConquerorSkySplit(this.position, opponentPos, 0xdc2626);
      } else if (cid === 'roger_king') {
        col = 0xb90017;
        sec = 0x140008;
        vfx.spawnConquerorSkySplit(this.position, opponentPos, 0xd0001e);
      } else if (cid === 'zoro') {
        col = this.formIndex === 1 ? 0xa855f7 : 0x22c55e;
        sec = this.formIndex === 2 ? 0xfef08a : 0xbef264;
      } else if (cid === 'zoro_pre_ts') {
        if (this.formIndex === 1) {
          col = 0xf97316;
          sec = 0x38bdf8;
          burn = true;
        } else if (this.formIndex === 2) {
          col = 0xa855f7;
          sec = 0xe2e8f0;
        } else {
          col = 0x22c55e;
          sec = 0xbef264;
        }
      } else if (cid === 'rayleigh_dark') {
        col = 0xe11d48;
        sec = 0xe2e8f0;
      } else if (cid === 'law_surgeon') {
        col = 0x06b6d4;
        sec = 0x4ade80;
        vfx.spawnOpeSurgicalRoom(opponentPos, aimYaw, 0x06b6d4, 0x4ade80);
      } else if (cid === 'fujitora_gravity') {
        col = 0x9333ea;
        sec = 0xe9d5ff;
      } else if (cid === 'brook_soul' || cid === 'brook_pre_ts') {
        col = 0x38bdf8;
        sec = 0xe0f2fe;
      } else if (cid === 'loki_elbaf') {
        col = this.formIndex === 1 ? 0xef4444 : 0xa855f7;
        sec = 0xfacc15;
        vfx.spawnLokiYggdrasilSlam(
          opponentPos,
          this.formIndex === 1 ? 15.5 : 14.0,
          col,
          sec,
          true
        );
        this.cb.onGroundImpact?.(opponentPos, 10.5, col);
        this.cb.onCameraTrauma(0.86);
        this.cb.onImpactFrame('bw', 85);
      }

      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'sovereign_slash',
        origin: _tmpOrigin,
        direction: _tmpDir,
        speed: 35,
        maxLife: 1.54,
        radius: 4.4,
        damage: baseUltDmg,
        knockback: 34,
        color: col,
        secondaryColor: sec,
        burn,
        guardBreak: true,
        hakiLightning: cid !== 'zoro_pre_ts' && cid !== 'brook_pre_ts',
        isUltimateProjectile: true,
        ultCastId: castId,
      });

      // Zoro King of Hell (Form 2) & Pre-TS Hiryuu Kaen (Form 1): Coiled 3D Dragon riding inside the Sovereign Wave!
      if ((cid === 'zoro' && this.formIndex === 2) || (cid === 'zoro_pre_ts' && this.formIndex === 1)) {
        this.projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'dragon_slash',
          origin: _tmpOrigin,
          direction: _tmpDir,
          speed: 35,
          maxLife: 1.52,
          radius: 2.6,
          damage: Math.round(baseUltDmg * 0.45),
          knockback: 30,
          color: col,
          secondaryColor: sec,
          burn,
          guardBreak: true,
          hakiLightning: cid === 'zoro',
          isUltimateProjectile: true,
          ultCastId: castId,
        });
      }
      return;
    }

    // 3.5. Kaido Azure Dragon (Form 1) & Flame Dragon (Form 3) — Colossal Kamehameha-Style Bolo Breath Fire Beam!
    if (cid === 'kaido' && (this.isKaidoDragonActive() || this.isKaidoFlameDragonActive())) {
      atk.projectileFired = true;
      const isFlame = this.isKaidoFlameDragonActive();
      _tmpJawOrigin
        .copy(this.position)
        .addScaledVector(_tmpDir, 2.8)
        .setY(this.position.y + Math.min(6.2, standH * 0.65));
      const distFromBody = Math.max(
        4.5,
        Math.hypot(opponentPos.x - this.position.x, opponentPos.z - this.position.z)
      );
      _tmpDownDir.set(_tmpDir.x, 0, _tmpDir.z);
      if (_tmpDownDir.lengthSq() < 0.01) this.getForwardVector(_tmpDownDir);
      _tmpDownDir.normalize();
      _tmpDownDir.y = THREE.MathUtils.clamp(
        (opponentPos.y + 1.6 - _tmpJawOrigin.y) / distFromBody,
        -0.45,
        0.35
      );
      _tmpDownDir.normalize();
      this.sound.playFireWhoosh();
      this.cb.onCameraTrauma(isFlame ? 0.94 : 0.86);
      this.cb.onImpactFrame('invert', isFlame ? 92 : 78);
      if (isFlame) {
        vfx.spawnPlasmaDome(this.position, 0x9333ea, 0xff5500, 1.8, 16.5, 0.56);
        vfx.spawnPlasmaDome(_tmpJawOrigin, 0xff4500, 0xfef08a, 2.2, 13.5, 0.48);
        vfx.spawnSpiralFireTunnel(_tmpJawOrigin, this.facingYaw, 0xff4500, 10);
        vfx.spawn3DLightningArcs(this.position, 12, 0xa855f7, 2.15);
        vfx.spawn3DLightningArcs(_tmpJawOrigin, 10, 0xc084fc, 1.9);
      }
      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'bolo_breath_beam',
        origin: _tmpJawOrigin,
        direction: _tmpDownDir,
        range: isFlame ? 74 : 56,
        duration: isFlame ? 1.88 : 1.48,
        radius: isFlame ? 6.6 : 3.5,
        tickInterval: 0.16,
        damage: Math.max(36, Math.round(baseUltDmg * (isFlame ? 0.27 : 0.24))),
        knockback: isFlame ? 32 : 22,
        color: isFlame ? 0xff4500 : 0xff5500,
        secondaryColor: 0xfef08a,
        lightningColor: isFlame ? 0xa855f7 : undefined,
        beamScale: isFlame ? 1.72 : 1.0,
        burn: true,
        guardBreak: true,
        hakiLightning: true,
        isUltimateProjectile: true,
        ultCastId: castId,
        aoeSplashRadius: isFlame ? 24.5 : 12.0,
      });
      return;
    }

    // 4. Colossal Lasers, Dragon Breaths, Coup de Vent & Railguns ('maser_laser', 48m-56m)
    if (
      cid === 'franky_cyborg' ||
      cid === 'franky_pre_ts' ||
      (cid === 'loki_elbaf' && this.formIndex >= 2) ||
      (cid === 'doflamingo_string' && this.formIndex === 0) ||
      cid === 'kid_magnet' ||
      cid === 'lucci_leopard'
    ) {
      atk.projectileFired = true;
      this.sound.playFireWhoosh();
      let col = accent;
      let sec = 0xfef08a;
      let burn = Boolean(atk.skillSpec.burn);
      let laserOrigin = _tmpOrigin;
      let laserDir = _tmpDir;
      if (cid === 'franky_cyborg') {
        col = 0x06b6d4;
        sec = 0xfacc15;
        burn = true;
      } else if (cid === 'franky_pre_ts') {
        col = 0x38bdf8;
        sec = 0xf8fafc;
      } else if (cid === 'loki_elbaf') {
        col = 0x7e22ce;
        sec = 0xfacc15;
        if (this.formIndex >= 3) {
          _tmpJawOrigin
            .copy(this.position)
            .addScaledVector(_tmpDir, 2.7)
            .setY(this.position.y + Math.min(6.8, standH * 0.62));
          const distFromBody = Math.max(
            4.5,
            Math.hypot(opponentPos.x - this.position.x, opponentPos.z - this.position.z)
          );
          _tmpDownDir.set(_tmpDir.x, 0, _tmpDir.z);
          if (_tmpDownDir.lengthSq() < 0.01) this.getForwardVector(_tmpDownDir);
          _tmpDownDir.normalize();
          _tmpDownDir.y = THREE.MathUtils.clamp(
            (opponentPos.y + 1.6 - _tmpJawOrigin.y) / distFromBody,
            -0.45,
            0.35
          );
          _tmpDownDir.normalize();
          laserOrigin = _tmpJawOrigin;
          laserDir = _tmpDownDir;
        }
        vfx.spawnNidhoggrRagnarokBreath(laserOrigin, opponentPos, aimYaw, true);
        if (this.formIndex === 2) {
          vfx.spawnNidhoggrClawStorm(this.position, opponentPos, aimYaw, 0xa855f7, 0xfacc15);
          this.cb.onCameraTrauma(0.88);
          this.cb.onImpactFrame('invert', 85);
        } else {
          vfx.spawnLokiYggdrasilSlam(opponentPos, 18.5, 0x7e22ce, 0xfacc15, true);
          this.cb.onGroundImpact?.(opponentPos, 12.5, 0xfacc15);
          this.cb.onCameraTrauma(0.92);
          this.cb.onImpactFrame('invert', 95);
        }
      } else if (cid === 'doflamingo_string') {
        col = 0xf97316;
        sec = 0xf43f5e;
        burn = true;
      }

      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'maser_laser',
        origin: laserOrigin,
        direction: laserDir,
        speed: 35,
        maxLife: 1.6,
        radius: 3.4,
        damage: baseUltDmg,
        knockback: 34,
        color: col,
        secondaryColor: sec,
        burn,
        guardBreak: true,
        hakiLightning: true,
        isUltimateProjectile: true,
        ultCastId: castId,
      });

      if (cid === 'franky_pre_ts') {
        this.projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'tornado',
          origin: this.position,
          direction: _tmpDir,
          speed: 24,
          maxLife: 1.7,
          radius: 3.2,
          damage: Math.round(baseUltDmg * 0.45),
          knockback: 30,
          color: 0xbae6fd,
          guardBreak: true,
          isUltimateProjectile: true,
          ultCastId: castId,
        });
      }
      return;
    }

    // 5. Sky-to-Earth Cosmic Meteors, Miniature Suns & Raigo Thunder-Spheres ('colossal_meteor' from y=24m!)
    if (
      (cid === 'fujitora_gravity' && this.formIndex >= 1) ||
      (cid === 'enel_god' && this.formIndex >= 1) ||
      (cid === 'ace_flame' && this.formIndex >= 2) ||
      cid === 'akainu_magma'
    ) {
      atk.projectileFired = true;
      this.sound.playFireWhoosh();
      const meteorCount = cid === 'akainu_magma' ? 3 : 1;
      const col =
        cid === 'fujitora_gravity'
          ? 0x7e22ce
          : cid === 'enel_god'
            ? 0x1d4ed8
            : cid === 'akainu_magma'
              ? 0xdc2626
              : 0xf97316;
      const sec =
        cid === 'fujitora_gravity'
          ? 0xf97316
          : cid === 'enel_god'
            ? 0xfef08a
            : cid === 'akainu_magma'
              ? 0xf97316
              : 0xfef08a;

      for (let i = 0; i < meteorCount; i++) {
        const lateral = meteorCount === 1 ? 0 : (i - 1) * 4.2;
        const rightX = Math.cos(aimYaw);
        const rightZ = -Math.sin(aimYaw);
        const targetX = opponentPos.x + rightX * lateral;
        const targetZ = opponentPos.z + rightZ * lateral;
        _tmpSkyOrigin.set(
          targetX - _tmpDir.x * 9.5,
          24.0 + i * 2.4,
          targetZ - _tmpDir.z * 9.5
        );
        _tmpDownDir.set(targetX, 0.8, targetZ).sub(_tmpSkyOrigin).normalize();
        this.projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'colossal_meteor',
          origin: _tmpSkyOrigin,
          direction: _tmpDownDir,
          speed: 30,
          maxLife: 1.65,
          radius: meteorCount > 1 ? 4.4 : 5.2,
          damage: meteorCount > 1 ? Math.round(baseUltDmg * 0.55) : baseUltDmg,
          knockback: 36,
          color: col,
          secondaryColor: sec,
          burn: cid !== 'enel_god',
          guardBreak: true,
          hakiLightning: true,
          isUltimateProjectile: true,
          ultCastId: castId,
          aoeSplashRadius: 14.0,
        });
      }
      return;
    }

    // 6. Enel Form 0 (Mamaragan) & Nami (Zeus Raitei / Thunderlance) Sky Thunder-Spear Strike onto Opponent!
    if (cid === 'enel_god' || cid === 'nami_storm' || cid === 'nami_pre_ts') {
      atk.projectileFired = true;
      const bolts = cid === 'enel_god' ? 5 : 2;
      vfx.spawnRagnirThunderFall(opponentPos, 0x38bdf8, 0xfacc15);
      for (let i = 0; i < bolts; i++) {
        const off = (i - (bolts - 1) / 2) * 2.6;
        const rightX = Math.cos(aimYaw);
        const rightZ = -Math.sin(aimYaw);
        const tx = opponentPos.x + rightX * off;
        const tz = opponentPos.z + rightZ * off;
        _tmpSkyOrigin.set(tx - _tmpDir.x * 3.5, 22.5, tz - _tmpDir.z * 3.5);
        _tmpDownDir.set(tx, opponentPos.y + 1.0, tz).sub(_tmpSkyOrigin).normalize();
        this.projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'lightning_bolt',
          origin: _tmpSkyOrigin,
          direction: _tmpDownDir,
          speed: 39,
          maxLife: 1.2,
          radius: 2.8,
          damage: bolts > 2 ? Math.round(baseUltDmg * 0.45) : baseUltDmg,
          knockback: 30,
          color: 0x38bdf8,
          secondaryColor: 0xfacc15,
          guardBreak: true,
          hakiLightning: true,
          isUltimateProjectile: true,
          ultCastId: castId,
        });
      }
      return;
    }

    // 7. Kizaru (7-Beam Yasakani no Magatama), Doflamingo (God Threads / Birdcage), Boa (Slave Arrow), Ace Forms 0-1
    if (
      cid === 'kizaru_light' ||
      cid === 'doflamingo_string' ||
      cid === 'boa_empress' ||
      cid === 'ace_flame'
    ) {
      atk.projectileFired = true;
      if (cid === 'ace_flame' && this.formIndex === 0) {
        this.projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'sovereign_slash',
          origin: _tmpOrigin,
          direction: _tmpDir,
          speed: 34,
          maxLife: 1.5,
          radius: 4.2,
          damage: baseUltDmg,
          knockback: 32,
          color: 0xf97316,
          secondaryColor: 0xfef08a,
          burn: true,
          guardBreak: true,
          isUltimateProjectile: true,
          ultCastId: castId,
        });
        return;
      }
      const count = cid === 'kizaru_light' ? 7 : 5;
      const kind: 'fire_beam' | 'lightning_bolt' | 'crescent_slash' =
        cid === 'doflamingo_string' && this.formIndex >= 2
          ? 'lightning_bolt'
          : cid === 'doflamingo_string'
            ? 'crescent_slash'
            : 'fire_beam';
      const col =
        cid === 'kizaru_light'
          ? 0xfacc15
          : cid === 'boa_empress' || cid === 'doflamingo_string'
            ? 0xec4899
            : 0xf97316;
      const launchOrigin =
        cid === 'kizaru_light'
          ? _tmpSkyOrigin.copy(this.position).setY(Math.max(this.position.y + 3.4, 6.2))
          : _tmpOrigin;

      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * (cid === 'kizaru_light' ? 0.085 : 0.11);
        _tmpShotDir
          .copy(opponentPos)
          .setY(opponentPos.y + 1.1)
          .sub(launchOrigin)
          .normalize()
          .applyAxisAngle(_axisY, spread);
        this.projectiles.spawn({
          ownerSlot: this.slot,
          kind,
          origin: launchOrigin,
          direction: _tmpShotDir,
          speed: cid === 'kizaru_light' ? 40 : 35,
          maxLife: 1.45,
          radius: 2.1,
          damage: Math.round(baseUltDmg * (count >= 7 ? 0.34 : 0.42)),
          knockback: 28,
          color: col,
          secondaryColor: 0xfef08a,
          burn: cid === 'ace_flame' || cid === 'kizaru_light',
          guardBreak: true,
          hakiLightning: cid !== 'ace_flame',
          isUltimateProjectile: true,
          ultCastId: castId,
        });
      }
      return;
    }

    // 8. Dragon / Phoenix / Wolf / Hydra / Tsunami / Ice-Pheasant / Smoke Tornado Cross-Arena Ultimates!
    if (
      cid === 'usopp_sogeking' ||
      cid === 'usopp_snipe' ||
      cid === 'magellan_venom' ||
      cid === 'smoker_white' ||
      cid === 'jinbe_tide' ||
      cid === 'aokiji_frost' ||
      cid === 'marco_phoenix' ||
      cid === 'sabo_flame' ||
      cid === 'crocodile_sand' ||
      cid === 'katakuri_mochi'
    ) {
      atk.projectileFired = true;
      if (cid === 'smoker_white' || cid === 'crocodile_sand') {
        this.projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'tornado',
          origin: this.position,
          direction: _tmpDir,
          speed: 25,
          maxLife: 1.95,
          radius: 3.7,
          damage: baseUltDmg,
          knockback: 32,
          color: cid === 'smoker_white' ? 0xe2e8f0 : 0xd97706,
          guardBreak: true,
          isUltimateProjectile: true,
          ultCastId: castId,
        });
        return;
      }

      const waves =
        cid === 'magellan_venom' || cid === 'aokiji_frost' || (cid === 'usopp_sogeking' && this.formIndex === 0)
          ? 3
          : 1;
      const col =
        cid === 'usopp_snipe'
          ? 0x22c55e
          : cid === 'magellan_venom'
            ? this.formIndex >= 1
              ? 0xdc2626
              : 0x9333ea
            : cid === 'jinbe_tide'
              ? 0x0ea5e9
              : cid === 'aokiji_frost'
                ? 0x38bdf8
                : cid === 'marco_phoenix'
                  ? 0x06b6d4
                  : 0xf97316;

      for (let i = 0; i < waves; i++) {
        const spread = (i - (waves - 1) / 2) * 0.16;
        _tmpShotDir.copy(_tmpDir).applyAxisAngle(_axisY, spread);
        this.projectiles.spawn({
          ownerSlot: this.slot,
          kind: cid === 'usopp_sogeking' && this.formIndex === 0 ? 'fire_beam' : 'dragon_slash',
          origin: _tmpOrigin,
          direction: _tmpShotDir,
          speed: 34,
          maxLife: 1.55,
          radius: waves > 1 ? 2.5 : 3.2,
          damage: waves > 1 ? Math.round(baseUltDmg * 0.52) : baseUltDmg,
          knockback: 33,
          color: col,
          secondaryColor: 0xfef08a,
          burn: cid === 'usopp_sogeking' || cid === 'marco_phoenix' || cid === 'sabo_flame',
          guardBreak: true,
          hakiLightning: true,
          isUltimateProjectile: true,
          ultCastId: castId,
        });
      }
      return;
    }

    // 9. Island-Shattering Quakes, Black Hole, Galaxy Impact, Golden Daibutsu, Kaido Ragnaraku & Robin Bloom!
    if (
      cid === 'whitebeard_quake' ||
      cid === 'blackbeard_dark' ||
      cid === 'garp_fist' ||
      cid === 'sengoku_buddha' ||
      cid === 'kaido' ||
      cid === 'robin_bloom' ||
      cid === 'robin_pre_ts'
    ) {
      atk.projectileFired = true;
      const col =
        cid === 'whitebeard_quake'
          ? 0x38bdf8
          : cid === 'blackbeard_dark'
            ? 0x7e22ce
            : cid === 'garp_fist'
              ? 0xdc2626
              : cid === 'sengoku_buddha'
                ? 0xfacc15
                : cid === 'kaido'
                  ? 0x9333ea
                  : 0xe879f9;
      const sec = cid === 'blackbeard_dark' ? 0x09090b : 0xfef08a;
      vfx.spawnGalaxyImpactDome(this.position, col, sec);
      if (cid === 'garp_fist') {
        // Canon Garp Galaxy Impact: colossal Haki fist shockwave dome (already hits via 20.5-21.5m AoE),
        // NOT a flying sword crescent wave!
        return;
      }
      if (cid === 'robin_bloom' || cid === 'robin_pre_ts') {
        vfx.spawnEnergyPillar(opponentPos, col, 3.2, 20, 0.7);
      }
      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'sovereign_slash',
        origin: _tmpOrigin,
        direction: _tmpDir,
        speed: 33,
        maxLife: 1.48,
        radius: 4.3,
        damage: baseUltDmg,
        knockback: 36,
        color: col,
        secondaryColor: sec,
        burn: false,
        guardBreak: true,
        hakiLightning: cid !== 'robin_pre_ts',
        isUltimateProjectile: true,
        ultCastId: castId,
      });
    }
  }

  public get stunBarOffset(){
    return this.stunCrown.mesh.visible?Math.max(2,this.getRenderedWorldHeight()*.5):0;
  }

  public setMobaVisibility(visible:boolean){
    this.rig.root.visible=visible;
    if(!visible){
      this.dropView?.update(undefined,this.vfx,0,0);
      this.phantomCuts?.update(0,false);
    }
  }

  /** Thrown into the air by the server for `sec` seconds, `lift` metres high. */
  public throwUp(sec:number,lift:number):void {
    this.toss.start(sec,lift,this.slot%2?1:-1);
    this.velocity.set(0,0,0);
  }

  public get inToss():boolean { return this.toss.active; }

  /** Turns the body about its middle; the hero's own position stays where it is. */
  private poseToss():void {
    const body=this.customUniversal?.container ?? this.customVrm?.container ?? this.rig.bodyPivot;
    this.tossBody=body;
    this.tossPos.copy(body.position);
    this.tossQuat.copy(body.quaternion);
    _tossTurn.setFromEuler(_tossEuler.set(this.toss.pitch,this.toss.twist,0,'XYZ'));
    const mid=this.getRenderedWorldHeight()*.5/(this.rig.root.scale.y||1);
    body.position.y-=mid;
    body.position.applyQuaternion(_tossTurn);
    body.position.y+=mid;
    body.quaternion.premultiply(_tossTurn);
  }

  private restoreToss():void {
    if(!this.tossBody)return;
    this.tossBody.position.copy(this.tossPos);
    this.tossBody.quaternion.copy(this.tossQuat);
    this.tossBody=null;
  }

  public syncStun(seconds:number):void {
    if(seconds>0 && this.stunRemaining<=0){
      this.stunReactionTimer=.52;
      this.triggerHitFlash();
    }
    this.stunRemaining=seconds;
  }

  /** `dx`, `dz`: where the blow pushes (without them: straight back). `power`: .3 a jab … 1 an ultimate, 0 only the flash. */
  public triggerHitFlash(dx=0, dz=0, power=.35): void {
    if(!dx && !dz){dx=-Math.sin(this.facingYaw);dz=-Math.cos(this.facingYaw);}
    if(power>0)this.reaction.hit(dx,dz,this.activeAttack?.superArmor ? power*.4 : power);
    if(power>=.5){this.squashX=1+.08*power;this.squashY=1-.07*power;}
    this.hitFlashTimer = 0.05;
    this.rig.setHitFlash(true);
  }

  // Visual-only hit-stop vibration. The engine calls this while the duel simulation is frozen; only the
  // rendered rig moves (simulation position/velocity untouched). The first call captures the rig's
  // resting spot, clearHitstopShake() (or the next update()) puts it back.
  private readonly hitstopShakeBase = new THREE.Vector3();
  private hitstopShakeActive = false;

  public applyHitstopShake(offsetX: number, offsetZ: number): void {
    const root = this.rig.root;
    if (!this.hitstopShakeActive) {
      this.hitstopShakeBase.copy(root.position);
      this.hitstopShakeActive = true;
    }
    root.position.set(this.hitstopShakeBase.x + offsetX, this.hitstopShakeBase.y, this.hitstopShakeBase.z + offsetZ);
  }

  public clearHitstopShake(): void {
    if (!this.hitstopShakeActive) return;
    this.hitstopShakeActive = false;
    this.rig.root.position.copy(this.hitstopShakeBase);
  }

  public triggerCrowdControlImpact(duration:number, from:THREE.Vector3,displace=true):void {
    this.stunRemaining=duration;
    this.stunReactionTimer=.52;
    const dx=this.position.x-from.x;
    const dz=this.position.z-from.z;
    this.reaction.hit(dx,dz,.8);
    this.stunReactionSide=(dx*Math.cos(this.facingYaw)-dz*Math.sin(this.facingYaw))>=0?1:-1;
    this.hitFlashTimer=Math.max(this.hitFlashTimer,.12);
    this.rig.setHitFlash(true);
    if(!displace)return;
    this.velocity.x+=dx/(Math.hypot(dx,dz)||1)*Math.min(2.4,1.2+duration*.35);
    this.velocity.z+=dz/(Math.hypot(dx,dz)||1)*Math.min(2.4,1.2+duration*.35);
  }

  public update(
    dt: number,
    elapsed: number,
    moveInput: THREE.Vector3,
    opponent: Fighter,
    trainingMode: boolean,
    showcaseYaw?: number
  ): void {
    this.restoreToss();
    this.silenceSec=Math.max(0,this.silenceSec-dt);
    this.rootSec=Math.max(0,this.rootSec-dt);
    // Bulletproof NaN sanitization on core Fighter simulation state
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    if (!Number.isFinite(this.position.x)) this.position.x = 0;
    if (!Number.isFinite(this.position.y)) this.position.y = 0;
    if (!Number.isFinite(this.position.z)) this.position.z = 0;
    if (!Number.isFinite(this.velocity.x)) this.velocity.x = 0;
    if (!Number.isFinite(this.velocity.y)) this.velocity.y = 0;
    if (!Number.isFinite(this.velocity.z)) this.velocity.z = 0;
    if (!Number.isFinite(this.stateTimer)) this.stateTimer = 0;
    this.phantomCuts?.update(dt,this.rig.root.visible);
    // After-R stance ring (UltimateArt): follows the local MOBA hero while an R follow-up is armed, fades out otherwise.
    if(this.isMobaHero && !this.isRemoteControlled){
      const fr=this.follow?.band==='R' && this.hp>0 && this.rig.root.visible ? this.followReady : null;
      this.vfx.ultimateArt.stance(this,this.spec.id,this.formIndex,fr,fr?this.follow!.charges:0,this.position,
        this.dropGroundHeight?.(this.position.x,this.position.z)??0,this.getRenderedWorldHeight(),dt);
    }
    this.hitstopShakeActive=false; // update() re-syncs the rig, so any hit-stop shake base is stale now
    this.stunRemaining=this.hp>0?Math.max(0,this.stunRemaining-dt):0;
    if (this.stunReactionTimer > 0) this.stunReactionTimer = Math.max(0, this.stunReactionTimer - dt);
    this.passiveMs+=dt*1000;
    if(this.gesture>0)this.gesture=this.activeAttack||!this.canAct()?0:Math.max(0,this.gesture-dt);
    if(this.hp<=0)this.passive.drops=undefined;
    if(this.passive.drops && this.serverPassive===undefined && !this.isMobaHero){
      const reward=advanceDrops(this.passive,this.position,this.maxHp,dt);
      if(reward){
        const amount=Math.min(this.maxHp-this.hp,reward.heal);
        this.hp+=amount;

        if(amount>0)this.cb.onFloatingText(this.position,'+'+amount,'#80ffd5',1);
      }
    }
    const status=this.hp>0?this.passiveStatus:null;
    const flourish=status?.signature;
    if(flourish?.triggered && flourish.triggered!==this.lastSignature){
      this.lastSignature=flourish.triggered;
      if(this.rig.root.visible){
        const style=signatures[this.spec.id];
        const pos=this.position.clone();
        pos.y+=this.dropGroundHeight?.(pos.x,pos.z)??0;
        this.vfx.moves.sign({id:this.spec.id,form:this.formIndex,snake:this.subMode==='snakeman',tint:this.outfitTint,at:pos,yaw:this.facingYaw,floor:this.vfx.floorAt},this.getRenderedWorldHeight());
        this.cb.onFloatingText(pos,getAppLanguage()==='en'?style.en:style.vi,'#'+style.color.toString(16).padStart(6,'0'),1.06);
      }
    }
    if(status?.drops || this.dropView){
      this.dropView??=new DropView();
      this.dropView.update(status?.drops,this.vfx,elapsed,0,this.dropGroundHeight);
    }
    if(status || this.passiveRing.mesh.visible)
      this.passiveRing.update(this.spec.id,status,dt,this.getRenderedWorldHeight());
    if (!Number.isFinite(this.invulnTimer)) this.invulnTimer = 0;
    if (!Number.isFinite(this.hp)) this.hp = Math.max(1, this.maxHp || 100);
    if (!Number.isFinite(this.rage)) this.rage = 0;
    if (!Number.isFinite(this.stamina)) this.stamina = this.maxStamina;

    if (
      opponent &&
      Number.isFinite(opponent.position.x) &&
      Number.isFinite(opponent.position.y) &&
      Number.isFinite(opponent.position.z)
    ) {
      this.lastOpponentDist = this.position.distanceTo(opponent.position);
    }
    const aimPos = this.aimDirector || this.activeAttack?.targeted ? this.castAimPos : opponent.position;
    if (this.activeAttack?.targeted) this.lastOpponentDist=Math.hypot(aimPos.x-this.position.x,aimPos.z-this.position.z);
    let emitApex = false;
    let comboBeat = -1;
    if (this.activeAttack && this.isZoroWE(this.activeAttack.skillSlot)) {
      // Reorient through startup, including when the dash crosses the target.
      // Never displace a close target to an artificial point ahead of Zoro.
      if (this.activeAttack.elapsed < this.activeAttack.startupSec) {
        this.faceTarget(aimPos);
        this.yawDampState.yaw=this.facingYaw;
        if (!this.aimDirector) this.castAimYaw=this.facingYaw;
      }
      this.lastOpponentDist=this.position.distanceTo(aimPos);
    } else if (this.aimDirector && this.activeAttack && !this.activeAttack.targeted) {
      // A lunge can carry the hero past the aim point: keep it ahead so nothing fires backwards.
      const fx = Math.sin(this.castAimYaw);
      const fz = Math.cos(this.castAimYaw);
      const ahead = (aimPos.x - this.position.x) * fx + (aimPos.z - this.position.z) * fz;
      if (ahead < 2) {
        aimPos.x += fx * (2 - ahead);
        aimPos.z += fz * (2 - ahead);
      }
      this.lastOpponentDist = this.position.distanceTo(aimPos);
    }

    if (
      this.state === 'idle' ||
      this.state === 'move' ||
      this.state === 'guard' ||
      this.state === 'jump' ||
      this.state === 'ko'
    ) {
      this.lockedStateElapsedSec = 0;
    } else {
      this.lockedStateElapsedSec += dt;
      if (
        (this.state === 'attack' || this.state === 'skill' || this.state === 'ultimate') &&
        !this.activeAttack &&
        this.lockedStateElapsedSec > 0.35
      ) {
        this.state = 'idle';
        this.lockedStateElapsedSec = 0;
      } else if (this.lockedStateElapsedSec > 4.8) {
        this.activeAttack = null;
        this.elasticLimbs?.cancelAll();
        this.rig.setLimbStretch('none', 1);
        this.stateTimer = 0;
        this.state = 'idle';
        this.velocity.set(0, 0, 0);
        this.lockedStateElapsedSec = 0;
      }
    }
    for (let i = 0; i < SKILL_SLOTS.length; i++) {
      const k = SKILL_SLOTS[i];
      if (this.cooldowns[k] > 0) {
        this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
      }
    }
    for (const sid in this.customSkillCooldowns) {
      if (this.customSkillCooldowns[sid] > 0) {
        this.customSkillCooldowns[sid] = Math.max(0, this.customSkillCooldowns[sid] - dt);
      }
    }
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.recentGuardDashTimer > 0) this.recentGuardDashTimer = Math.max(0, this.recentGuardDashTimer - dt);
    if (this.dashGuardJChainTimer > 0) this.dashGuardJChainTimer = Math.max(0, this.dashGuardJChainTimer - dt);
    if (this.jkiFeintWindowTimer > 0) this.jkiFeintWindowTimer = Math.max(0, this.jkiFeintWindowTimer - dt);
    if (this.jjloLauncherWindowTimer > 0) this.jjloLauncherWindowTimer = Math.max(0, this.jjloLauncherWindowTimer - dt);
    if (this.uiSkillChainWindowTimer > 0) this.uiSkillChainWindowTimer = Math.max(0, this.uiSkillChainWindowTimer - dt);
    if (this.wetTimer > 0) this.wetTimer = Math.max(0, this.wetTimer - dt);
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
    else this.slowPct = .28;
    if (this.armorShredTimer > 0) this.armorShredTimer = Math.max(0, this.armorShredTimer - dt);
    if (this.bleedTimer > 0 && this.state !== 'ko') {
      this.bleedTimer -= dt;
      this.bleedTickAcc += dt;
      if (this.bleedTickAcc >= 0.55) {
        this.bleedTickAcc = 0;
        this.hp = Math.max(1, this.hp - this.incomingDamage(12));
      }
    }
    if (this.shipPoisonTimer > 0 && this.state !== 'ko') {
      this.shipPoisonTimer = Math.max(0, this.shipPoisonTimer - dt);
      this.shipPoisonTickAcc += dt;
      if (this.shipPoisonTickAcc >= 0.5) {
        this.shipPoisonTickAcc -= 0.5;
        const poisonDmg = Math.max(3, Math.round(this.shipPoisonDps * 0.5));
        this.hp = Math.max(1, this.hp - this.incomingDamage(poisonDmg));
        this.vfx.spawnShipPoisonTickVfx(this.position, this.shipPoisonDualBurn);
        this.cb.onFloatingText(
          this.position,
          `ĐỘC PHÁO HẠM -${poisonDmg}`,
          this.shipPoisonDualBurn ? '#f472b6' : '#4ade80',
          0.84
        );
        this.checkAndTriggerHpThresholds();
      }
      if (this.shipPoisonTimer <= 0) {
        this.shipPoisonDps = 0;
        this.shipPoisonTickAcc = 0;
        this.shipPoisonDualBurn = false;
      }
    }
    if (this.shipArmorBuffTimer > 0) {
      this.shipArmorBuffTimer = Math.max(0, this.shipArmorBuffTimer - dt);
      if (this.state !== 'ko') {
        this.shipBastionAuraAcc += dt;
        if (this.shipBastionAuraAcc >= 0.48) {
          this.shipBastionAuraAcc = 0;
          this.vfx.spawnShipBastionAuraPulse(
            this.position,
            this.shipArmorBuffPct >= 25 ? 0xfbbf24 : 0x60a5fa
          );
        }
      }
      if (this.shipArmorBuffTimer <= 0) {
        this.shipArmorBuffPct = 0;
      }
    }
    if (this.shipAtkBuffTimer > 0) {
      this.shipAtkBuffTimer = Math.max(0, this.shipAtkBuffTimer - dt);
      if (this.shipAtkBuffTimer <= 0) {
        this.shipAtkBuffPct = 0;
      }
    }
    if (this.shipSpeedBuffTimer > 0) {
      this.shipSpeedBuffTimer = Math.max(0, this.shipSpeedBuffTimer - dt);
      if (this.shipSpeedBuffTimer <= 0) {
        this.shipSpeedBuffPct = 0;
      }
    }
    if (this.shipDefShredTimer > 0) {
      this.shipDefShredTimer = Math.max(0, this.shipDefShredTimer - dt);
      if (this.shipDefShredTimer <= 0) {
        this.shipDefShredPct = 0;
      }
    }
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) {
        this.comboChain = [];
        this.comboAnimStep = 0;
      }
    }
    if (this.comboHitTimer > 0) {
      this.comboHitTimer -= dt;
      if (this.comboHitTimer <= 0) {
        this.comboHitCount = 0;
        this.comboDamage = 0;
      }
    }
    this.timeSinceDamaged += dt;

    this.trailHp = THREE.MathUtils.damp(this.trailHp, this.hp, 4.5, dt);
    this.checkAndTriggerHpThresholds();

    if (trainingMode) {
      this.haki = Math.min(this.maxHaki, this.haki + 45 * dt);
      if (this.timeSinceDamaged > 4.2 && this.hp < this.maxHp && !this.isAwakened) {
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.55 * dt);
      }
    }

    if (!this.isBlocking && this.state !== 'dash') {
      this.stamina = Math.min(this.maxStamina, this.stamina + 24 * dt);
    }
    this.skillEnergy = Math.min(
      this.maxSkillEnergy,
      this.skillEnergy + (trainingMode ? 80 : 24) * dt
    );

    if (
      this.formIndex > 0 &&
      this.mobaUnlockedTier === null &&
      !trainingMode &&
      this.state !== 'ko' &&
      !this.isRemoteControlled
    ) {
      this.haki = Math.max(0, this.haki - this.currentForm.drainPerSec * dt);
      if (this.haki <= 0) {
        this.formIndex = 0;
        this.recomputeMaxHp(false);
        this.rig.applyFormVisual(0, this.subMode);
        if (this.equippedSkinId !== 'skin_default') {
          this.rig.applySkinOverride?.(this.equippedSkinId);
        }
        this.syncScale();
        this.sound.stopGear5Drums();
        this.cb.onFormChanged?.(this.slot);
        this.emitThrottledStatusText('HAKI DEPLETED', '#cbd5e1', 0.9, 3000, 'haki_depleted');
      }
    }

    if (this.burnTimer > 0 && this.state !== 'ko') {
      this.burnTimer -= dt;
      this.burnTickAcc += dt;
      if (this.burnTickAcc >= 0.45) {
        this.burnTickAcc = 0;
        this.hp = Math.max(1, this.hp - this.incomingDamage(22));
        _tmpAuraPos.set(this.position.x, this.position.y + 1.5, this.position.z);
        this.vfx.spawnSprite('fire', _tmpAuraPos, {
          color: 0xf97316,
          startScale: 1.0,
          endScale: 0.3,
          maxLife: 0.25,
        });
      }
    }

    if (
      this.isKaidoFlameDragonActive() &&
      this.state !== 'ko' &&
      opponent.state !== 'ko' &&
      this.position.distanceTo(opponent.position) < 5.6
    ) {
      opponent.burnTimer = Math.max(opponent.burnTimer, 1.5);
    }

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) {
        this.rig.setHitFlash(false);
      }
    }

    if (this.stealthTimer > 0) {
      this.stealthTimer -= dt;
      if (this.stealthTimer <= 0) {
        this.setStealthOpacity(1);
      }
    }

    const wetMult = this.wetTimer > 0 ? 0.58 : 1.0;
    const slowMult = this.slowTimer > 0 ? 1 - this.slowPct : 1.0;
    const awakenSpd = this.isAwakened ? 1.12 : 1.0;
    const shipSpdMult = this.shipSpeedBuffTimer > 0 ? 1 + this.shipSpeedBuffPct / 100 : 1.0;
    const moveSpeed = this.isMobaHero ? this.riftSpeed * wetMult * slowMult :
      this.spec.baseStats.speed *
      this.currentForm.multipliers.speed *
      this.effectiveCombatStats.moveSpeedMult *
      wetMult *
      slowMult *
      awakenSpd *
      shipSpdMult;

    if (this.state === 'dash') {
      this.dashTimer -= dt;
      const dashSpeed = moveSpeed * 2.5;
      this.velocity.x = this.dashDir.x * dashSpeed;
      this.velocity.z = this.dashDir.z * dashSpeed;
      if (this.dashTimer <= 0) {
        this.state = this.isGrounded ? 'idle' : 'jump';
      }
    } else if (
      this.state === 'attack' ||
      this.state === 'skill' ||
      this.state === 'ultimate'
    ) {
      const atk = this.activeAttack;
      if (atk) {
        const vfx = atk.drawn ? NO_VFX : this.vfx;
        atk.elapsed += dt * (this.isMobaHero && this.state === 'attack' ? 1 + this.riftAttackSpeed / 100 : 1);
        // Keep melee, projectile and area resolution behind the actual visual contact,
        // including when attack speed advances the simulation faster than the VFX.
        if (atk.contact?.pending && !atk.contact.blades && atk.elapsed >= atk.startupSec) {
          atk.contact.waited += dt;
          if (atk.contact.waited < 1.5) atk.elapsed = Math.max(0, atk.startupSec - 0.0001);
          else { // A discarded visual must never lock the fighter or deal a ghost hit.
            atk.hitsRemaining = 0;
            atk.projectileFired = true;
          }
        }
        if (atk.targeted?.heldMs !== undefined) {
          // Drawn back and waiting: the blow itself does not begin before the button is pressed again.
          atk.targeted.heldMs += dt * 1000;
          atk.elapsed = Math.min(atk.elapsed, atk.targeted.cast.spec.windup * .3);
        }
        const total = atk.startupSec + atk.activeSec + atk.recoverySec;
        if (atk.follow) this.tickFollowFx(atk);

        if (atk.snakemanHoming && atk.remoteImpactPos && opponent) {
          _tmpDir.copy(aimPos).sub(this.position);
          const oppDist = _tmpDir.length();
          if (oppDist > 28.0 && oppDist > 1e-4) {
            _tmpDir.multiplyScalar(28.0 / oppDist);
            _tmpImpact.copy(this.position).add(_tmpDir);
          } else {
            _tmpImpact.copy(aimPos);
          }
          const actR = this.isMobaHero ? Infinity : getActiveArenaRadius() - 1.2;
          _tmpImpact.x = THREE.MathUtils.clamp(_tmpImpact.x, -actR, actR);
          _tmpImpact.z = THREE.MathUtils.clamp(_tmpImpact.z, -actR, actR);
          const followAlpha = 1 - Math.exp(-16 * dt);
          atk.remoteImpactPos.lerp(_tmpImpact, followAlpha);
        }

        // Boundman spring-release launch burst: red-black Haki lightning + Sonic air explosion right when compressed fist snaps out!
        if (
          !atk.boundmanLaunchVfxFired &&
          atk.elapsed >= atk.startupSec &&
          !atk.isGatlingStorm &&
          this.isLuffyFighter() &&
          this.isGear4Active() &&
          this.subMode === 'boundman'
        ) {
          atk.boundmanLaunchVfxFired = true;
          this.getForwardVector(_fwd);
          const rightX = Math.cos(this.facingYaw);
          const rightZ = -Math.sin(this.facingYaw);
          const hScale = THREE.MathUtils.clamp(this.getRenderedWorldHeight() / 3.2, 1.0, 2.25);
          const sideOff = (atk.strikeSide ?? 0) * 0.42 * hScale;
          _tmpOrigin.set(
            this.position.x + _fwd.x * (1.32 * hScale) + rightX * sideOff,
            this.position.y + 1.56 * Math.min(2.0, hScale),
            this.position.z + _fwd.z * (1.32 * hScale) + rightZ * sideOff
          );
          const isHeavyBoundman =
            atk.isUltimate || atk.isSkill || atk.hitstopKey === 'heavy';
          vfx.spawnHakiLightningBurst(
            _tmpOrigin,
            isHeavyBoundman ? 8 : 5,
            0x9f1239
          );
          vfx.spawnSonicCone(
            _tmpOrigin,
            this.facingYaw,
            0xdc2626,
            (isHeavyBoundman ? 1.55 : 1.22) * Math.min(1.45, hScale),
            isHeavyBoundman ? 21 : 17
          );
          vfx.spawnShockwave(
            _tmpOrigin,
            0xffffff,
            0.46 * Math.min(1.4, hScale),
            (isHeavyBoundman ? 4.8 : 3.2) * Math.min(1.4, hScale),
            0.18,
            Math.PI * 0.5
          );
          this.squashX = 0.88;
          this.squashY = 1.12;
        }

        // Queue once, then sample the animated bones after this frame's pose update.
        if (!atk.strikeApexVfxFired && this.computePhaseLockedAttackProgress(atk) >= 0.36) {
          atk.strikeApexVfxFired = true;
          emitApex = true;
        }
        if (atk.mouseRoute) {
          const lead=Math.min(.065,atk.hitInterval*.5);
          const last=(atk.totalHits??1)-1;
          const beat=Math.min(last,Math.floor((atk.elapsed-atk.startupSec+lead)/atk.hitInterval));
          if (beat>=0 && beat>(atk.elasticBeat??-1)) {
            atk.elasticBeat=beat;
            comboBeat=beat;
            const {side,variant}=chainBeat(this.spec.id,this.formIndex,atk.mouseRoute,beat,beat===last,this.subMode==='snakeman');
            atk.chainVariant=variant;
            if(this.elasticLimbs && this.isLuffyFighter())this.playElasticBeat(atk,atk.mouseRoute,beat,aimPos);
            else {
              atk.strikeSide=side;
              atk.motionStyle=CHAIN_MOTIONS[HERO_STROKES[this.spec.id][0]][variant];
              this.customUniversal?.playClip('skill',{motionStyle:atk.motionStyle,strikeSide:side,comboStep:beat,
                durationSec:beat===last?.32:atk.hitInterval,retrigger:true});
            }
          }
        }
        if (!atk.mouseRoute &&
          (atk.isGatlingStorm ||
            atk.motionStyle === 'combo_flurry_barrage' ||
            atk.motionStyle === 'flurry_kick' ||
            atk.motionStyle === 'flurry_kick_ult' ||
            atk.motionStyle === 'gatling_storm' ||
            atk.comboMoveId === 'light_5_flurry' ||
            atk.comboMoveId === 'combo_jjji_storm' ||
            atk.comboMoveId === 'combo_jju_burst' ||
            ((atk.extendedComboId !== undefined || atk.isCustomSkill) &&
              (atk.totalHits ?? 1) > 1)) &&
          atk.elapsed >= atk.startupSec &&
          atk.elapsed <= atk.startupSec + atk.activeSec &&
          atk.elapsed - (atk.lastFlurryRingTime ?? 0) >=
            Math.max(0.065, Math.min(0.11, atk.hitInterval))
        ) {
          atk.lastFlurryRingTime = atk.elapsed;
          const tickIdx = atk.multiHitVfxTickIndex ?? 0;
          atk.multiHitVfxTickIndex = tickIdx + 1;
          const nextSide: 1 | -1 = tickIdx % 2 === 0 ? 1 : -1;
          atk.strikeSide = nextSide;
          const tickStyle = nextSide === 1 ? 'combo_jab_right' : 'combo_hook_left';
          this.getForwardVector(_fwd);
          if ((this.spec.id as string) === 'loki_elbaf') {
            const lokiHScale = THREE.MathUtils.clamp(this.getRenderedWorldHeight() / 3.2, 1.35, 2.25);
            // Rhythmic forward lunge pulses synced with every alternating Ragnir cleave / Níðhöggr claw!
            if (!atk.breath) {
              this.velocity.x += _fwd.x * 5.2;
              this.velocity.z += _fwd.z * 5.2;
            }
            _tmpOrigin.set(
              this.position.x + _fwd.x * (1.55 * lokiHScale),
              this.position.y + 1.56 * lokiHScale,
              this.position.z + _fwd.z * (1.55 * lokiHScale)
            );
            if (this.formIndex <= 1) {
              vfx.spawnLokiRagnirCleaveArc(_tmpOrigin, this.facingYaw, nextSide, {
                formIndex: this.formIndex,
                isHeavy: true,
                scale: lokiHScale,
                waveSpeed: 18,
                motionStyle: tickStyle,
              });
              vfx.spawn3DLightningArcs(_tmpOrigin, 4, 0xdc2626, 1.45 * lokiHScale);
            } else {
              vfx.spawnNidhoggrClawRend(_tmpOrigin, this.facingYaw, nextSide, {
                formIndex: this.formIndex,
                isHeavy: true,
                scale: lokiHScale,
                motionStyle: tickStyle,
              });
              vfx.spawn3DLightningArcs(_tmpOrigin, 5, 0xfacc15, 1.5 * lokiHScale);
            }
          } else if (atk.skillSpec?.type === 'black_mamba_sky_rain') {
            this.squashX = 1.04;
            this.squashY = .97;
            if (tickIdx % 3 === 0) this.sound.playGatlingHit(tickIdx + 1);
          } else if (atk.targeted && atk.isGatlingStorm) {
            // Alternate the shoulders with the rubber arms. Keep the screen clear around the torso.
            this.squashX=1.04;
            this.squashY=.97;
            if (tickIdx%3===0) {
              this.sound.playGatlingHit(tickIdx+1);
              _tmpOrigin.copy(this.castAimPos);
              _tmpOrigin.y+=1.55;
              vfx.spawnAirPopRing(_tmpOrigin,_fwd,this.isGear2Active()?0xffccd5:0xffe4c6,1.15);
            }
          } else {
            const rightX = Math.cos(this.facingYaw);
            const rightZ = -Math.sin(this.facingYaw);
            _tmpOrigin.set(
              this.position.x + _fwd.x * 1.35 + rightX * (nextSide * 0.25),
              this.position.y + 1.65 + (nextSide > 0 ? 0.12 : -0.1),
              this.position.z + _fwd.z * 1.35 + rightZ * (nextSide * 0.25)
            );
            const flurryHex = this.isPreTimeskipLuffy()
              ? this.isGear2Active()
                ? 0xffccd5
                : 0xffffff
              : this.getFormAccentHex();
            if (this.isSwordFighter()) {
              vfx.spawnSlashArc3D(_tmpOrigin, this.facingYaw, flurryHex, 1.28, nextSide * 0.46);
            }
            vfx.spawnComboPunchArc(
              _tmpOrigin,
              this.facingYaw,
              nextSide,
              flurryHex,
              atk.isSkill || atk.hitstopKey === 'heavy',
              tickStyle
            );
            vfx.spawnShockwave(_tmpOrigin, flurryHex, 0.34, 2.8, 0.14, Math.PI * 0.5);
            if (this.isLuffyFighter() && this.isGear5Active()) {
              vfx.spawnGear5ComicStarPop(_tmpOrigin, 3);
              vfx.spawnSteamOrNikaClouds(_tmpOrigin, 3, 0xffffff, 1.8);
            }
          }
        } else if (
          (this.spec.id as string) === 'loki_elbaf' &&
          atk.motionStyle === 'thunder_bagua_blitz' &&
          atk.elapsed >= atk.startupSec &&
          atk.elapsed <= atk.startupSec + atk.activeSec &&
          atk.elapsed - (atk.lastFlurryRingTime ?? 0) >= 0.065
        ) {
          atk.lastFlurryRingTime = atk.elapsed;
          const lokiAccent = this.getFormAccentHex();
          vfx.spawnShockwave(this.position, 0xdc2626, 0.75, 4.8, 0.22, Math.PI * 0.5);
          vfx.spawn3DLightningArcs(this.position, 5, lokiAccent, 1.65);
          vfx.spawn3DLightningArcs(this.position, 4, 0xfacc15, 1.45);
        }

        // Distinct Per-Skill Dynamic Trajectories (Soru Vanish, Rocket Slingshot, Sky-Walk Meteor Dive, Oni Giri Cross Scar)!
        if (atk.targeted) {
          if (atk.targeted.plan) this.updateStepCast(atk);
          else if (atk.targeted.heldMs === undefined) this.updateAimedUltimate(atk);
          else {
            const { cast, heldMs, ground } = atk.targeted;
            const dx = cast.target.x - this.position.x, dz = cast.target.z - this.position.z;
            if (Math.hypot(dx, dz) > .6) this.castAimYaw = Math.atan2(dx, dz);
            this.facingYaw = this.castAimYaw;
            this.velocity.x = this.velocity.z = 0;
            if (this.rig.root.visible) this.vfx.ultimateWarnings.grow(cast, heldMs, ground);
          }
        } else {
        // Only untargeted attacks can auto-blink, spawn a damaging projectile or auto-slam.
        if (atk.elapsed >= atk.startupSec && !atk.blinkExecuted) {
          atk.blinkExecuted = true;
          const accent = this.getFormAccentHex();

          if (atk.motionStyle === 'soru_blink') {
            vfx.spawnSoruVanishBurst(this.position, accent);
            if (atk.drawn) this.drawStep(true);
            this.sound.playTeleportBlink();
            if (this.spec.id === 'sanji') {
              this.stealthTimer = 0.28;
              this.setStealthOpacity(0.16);
            }
            // Teleport cleanly in front of / flanking opponent within arena bounds!
            _tmpDir.copy(aimPos).sub(this.position).setY(0);
            if (_tmpDir.lengthSq() < 0.01) this.getForwardVector(_tmpDir);
            else _tmpDir.normalize();
            const activeR = getActiveArenaRadius();
            const blinkX = THREE.MathUtils.clamp(
              aimPos.x - _tmpDir.x * 2.1,
              -(activeR - 2),
              activeR - 2
            );
            const blinkZ = THREE.MathUtils.clamp(
              aimPos.z - _tmpDir.z * 2.1,
              -(activeR - 2),
              activeR - 2
            );
            this.position.set(blinkX, aimPos.y, blinkZ);
            this.faceTarget(aimPos);
            vfx.spawnSoruVanishBurst(this.position, accent);
            if (atk.drawn) this.drawStep(true);
            if (this.spec.id === 'zoro') {
              vfx.spawnCrossSlashScar(aimPos, this.facingYaw, accent, 1.55);
              this.sound.playSwordSlash();
            }
          } else if (atk.motionStyle === 'rocket_slingshot') {
            // Slingshot body forward after rubber hands anchor ahead!
            this.faceTarget(aimPos);
            this.getForwardVector(_fwd);
            this.velocity.x = _fwd.x * 32;
            this.velocity.z = _fwd.z * 32;
            this.velocity.y = 4.2;
            vfx.spawnSonicCone(
              _tmpOrigin.copy(this.position).setY(this.position.y + 1.4),
              this.facingYaw,
              accent,
              1.65,
              21
            );
          } else if (atk.motionStyle === 'thunder_bagua_blitz') {
            this.getForwardVector(_fwd);
            const blitzSpd = (this.spec.id as string) === 'loki_elbaf' ? 37 : 35;
            this.velocity.x = _fwd.x * blitzSpd;
            this.velocity.z = _fwd.z * blitzSpd;
            if (this.spec.id === 'zoro') {
              vfx.spawnCrossSlashScar(aimPos, this.facingYaw, accent, 1.7);
            } else if ((this.spec.id as string) === 'loki_elbaf') {
              const lokiHScale = THREE.MathUtils.clamp(this.getRenderedWorldHeight() / 3.2, 1.35, 2.25);
              _tmpOrigin.set(
                this.position.x + _fwd.x * (1.8 * lokiHScale),
                this.position.y + 1.55 * lokiHScale,
                this.position.z + _fwd.z * (1.8 * lokiHScale)
              );
              vfx.spawnHakiLightningBurst(this.position, 12, 0xdc2626);
              if (this.formIndex <= 1) {
                vfx.spawnLokiRagnirCleaveArc(_tmpOrigin, this.facingYaw, 0, {
                  formIndex: this.formIndex,
                  isHeavy: true,
                  isFinisher: true,
                  scale: lokiHScale * 1.15,
                  waveSpeed: 22,
                  motionStyle: atk.motionStyle,
                });
              } else {
                vfx.spawnNidhoggrClawStorm(
                  this.position,
                  aimPos,
                  this.facingYaw,
                  0xa855f7,
                  0xfacc15
                );
              }
              this.cb.onCameraTrauma(0.55);
            } else if (this.isSanjiFighter() && atk.skillSpec?.type.includes('grill_shot')) {
              vfx.spawnCrossSlashScar(aimPos, this.facingYaw, 0xf97316, 1.5);
            } else {
              vfx.spawnHakiLightningBurst(this.position, 8, accent);
            }
          } else if (
            atk.motionStyle === 'vertical_split_kick' &&
            (atk.skillSpec?.type.includes('grill_shot') || atk.skillSpec?.type.includes('grill_cross'))
          ) {
            vfx.spawnCrossSlashScar(aimPos, this.facingYaw, 0xf97316, 1.5);
          }
        }

        // Sky-Walk / Ragnaraku / Thor Elephant Gun / Gear 4 Boundman King Kong Gun / Gear 5 Bajrang Gun Sky-Soar & Colossal Fist Descent!
        const isG5BajrangSkyUlt =
          atk.isUltimate &&
          this.isLuffyFighter() &&
          (this.isGear5Active() || atk.skillSpec?.type === 'gear5_bajrang_sky_ult');
        const isBoundmanKKGSkyUlt =
          atk.isUltimate &&
          this.isLuffyFighter() &&
          this.isGear4Active() &&
          this.subMode === 'boundman';
        if (
          atk.motionStyle === 'sky_meteor_drop' &&
          !atk.diveExecuted &&
          atk.elapsed < atk.startupSec &&
          atk.elapsed - (atk.lastSkyRingTime ?? 0) >= 0.11
        ) {
          atk.lastSkyRingTime = atk.elapsed;
          if (isG5BajrangSkyUlt) {
            vfx.spawnSteamOrNikaClouds(this.position, 6, 0xffffff, 3.8);
            vfx.spawnShockwave(this.position, 0xffffff, 0.9, 7.8, 0.32);
            vfx.spawn3DLightningArcs(this.position, 5, 0xdc2626, 1.55);
          } else if (isBoundmanKKGSkyUlt) {
            vfx.spawnSteamOrNikaClouds(this.position, 6, 0xf8fafc, 3.4);
            vfx.spawnSkyWalkRings(this.position, 0xdc2626);
          } else {
            vfx.spawnSkyWalkRings(
              this.position,
              this.isSanjiFighter() && this.formIndex >= 2 ? 0x38bdf8 : this.getFormAccentHex()
            );
          }
        }
        if (isG5BajrangSkyUlt && !atk.diveExecuted && atk.elapsed >= 0.4 && atk.elapsed < atk.startupSec) {
          // Hover heroically high in the heavens (y ~ 11m - 12m) while charging the island-sized Bajrang Fist!
          this.velocity.y = THREE.MathUtils.damp(this.velocity.y, 0.35, 14, dt);
        } else if (
          isBoundmanKKGSkyUlt &&
          !atk.diveExecuted &&
          atk.elapsed >= 0.36 &&
          atk.elapsed < atk.startupSec
        ) {
          // Hover heroically aloft while inflating the colossal diagonal King Kong fist!
          this.velocity.y = THREE.MathUtils.damp(this.velocity.y, 0.25, 14, dt);
          this.velocity.x *= 0.85;
          this.velocity.z *= 0.85;
        }
        if (
          atk.motionStyle === 'sky_meteor_drop' &&
          !atk.diveExecuted &&
          atk.elapsed >= atk.startupSec
        ) {
          atk.diveExecuted = true;
          const isKaminariThrow = Boolean(atk.skillSpec?.type.includes('throw_lightning'));
          if (isG5BajrangSkyUlt) {
            // Phase 2: Unleash the Colossal 8.5m 3D Obsidian Busoshoku Haki Island Fist onto the 23.5m battlefield!
            const bajrangTarget = atk.remoteImpactPos ?? aimPos;
            vfx.spawnBajrangColossalFistStrike(this.position, bajrangTarget);
            this.velocity.x = 0;
            this.velocity.z = 0;
            this.velocity.y = 1.2;
            this.sound.playFinisherBoom();
          } else if (isBoundmanKKGSkyUlt) {
            // Phase 2: Episode 733 Diagonal Sky-Dive King Kong Gun!
            const kkgTarget = atk.remoteImpactPos ?? aimPos;
            vfx.spawnKingKongGunSkyStrike(this.position, kkgTarget);
            this.velocity.x = 0;
            this.velocity.z = 0;
            this.velocity.y = 1.0;
            this.sound.playFinisherBoom();
            this.cb.onCameraTrauma(0.95);
            this.cb.onImpactFrame?.('invert', 82);
          } else if (!isKaminariThrow) {
            _tmpDir.copy(aimPos).sub(this.position);
            const horizDist = Math.hypot(_tmpDir.x, _tmpDir.z);
            if (horizDist > 0.2) {
              this.velocity.x = (_tmpDir.x / horizDist) * Math.min(28, horizDist * 3.8);
              this.velocity.z = (_tmpDir.z / horizDist) * Math.min(28, horizDist * 3.8);
            }
            this.velocity.y = -36;
            vfx.spawnSonicCone(
              _tmpOrigin.copy(this.position).setY(this.position.y + 1.2),
              this.facingYaw,
              this.getFormAccentHex(),
              1.8,
              22
            );
          }
        }
        if (isG5BajrangSkyUlt && atk.diveExecuted) {
          if (atk.elapsed < atk.startupSec + 0.34) {
            // Hold Sun God Nika high in the sky while the colossal Bajrang Fist crushes down!
            this.velocity.y = THREE.MathUtils.damp(this.velocity.y, 0, 16, dt);
          } else if (this.position.y > 0.2 && this.velocity.y > -26) {
            // Cleanly dive down after the island-shattering impact!
            this.velocity.y = -30;
          }
        } else if (isBoundmanKKGSkyUlt && atk.diveExecuted) {
          if (atk.elapsed < atk.startupSec + 0.38) {
            // Hold Boundman suspended while his colossal diagonal King Kong fist plunges down!
            this.velocity.y = THREE.MathUtils.damp(this.velocity.y, 0, 16, dt);
          } else if (this.position.y > 0.2 && this.velocity.y > -26) {
            // Cleanly dive down after the King Kong Gun impact!
            this.velocity.y = -30;
          }
        }
        if (
          (this.spec.id as string) === 'loki_elbaf' &&
          this.formIndex >= 3 &&
          atk.isUltimate &&
          atk.motionStyle === 'beam_cast_ult'
        ) {
          if (atk.elapsed >= atk.startupSec * 0.72 && atk.elapsed < atk.startupSec + atk.activeSec * 0.72) {
            // Hold Winged Black Dragon Níðhöggr aloft while sweeping its Ragnarok Sky Breath!
            this.velocity.y = THREE.MathUtils.damp(this.velocity.y, 0.25, 14, dt);
          } else if (atk.elapsed >= atk.startupSec + atk.activeSec * 0.72 && this.position.y > 0.2) {
            this.velocity.y = -24;
          }
        }

        if (
          atk.reflectsProjectiles &&
          atk.elapsed >= atk.startupSec &&
          atk.elapsed <= atk.startupSec + atk.activeSec
        ) {
          const reflectRadius = Math.max(6.4, atk.range);
          const reflected = this.projectiles.reflectNearby(this.slot, this.position, reflectRadius);
          if (reflected > 0) {
            this.sound.playPerfectParry();
            this.cb.onFloatingText(this.position, 'NIKA RUBBER REFLECT!', '#fef08a', 1.25);
          }
        }

        if (atk.elapsed >= atk.startupSec && !atk.projectileFired) {
          // What flies in a drawn move is already on its way: the shot below only does the harm, as far as it was drawn.
          if (atk.contact?.blades) {
            // The rendered cuts themselves perform collision. No second invisible missile.
            atk.projectileFired = true;
          } else if (atk.steadyCamera) {
            this.throwKaminari(atk);
          } else {
            this.projectiles.unseen = atk.drawn ?? 0;
            if (atk.isUltimate) this.fireUltimateProjectileIfNeeded(aimPos);
            else this.fireSkillProjectileIfNeeded(aimPos);
            this.projectiles.unseen = 0;
            this.getForwardVector(_fwd);
            _tmpImpact.copy(this.position).addScaledVector(_fwd, atk.range * 0.65);
            this.cb.onPropImpact(_tmpImpact, atk.range * 0.55, atk.damage);
          }
        }

        // Gear 3 Elephant Roc Gatling / Post-TS Roc Gatling storm trauma & colossal finisher slam at end of activeSec
        const isGear3StormUlt =
          atk.isUltimate &&
          atk.isGatlingStorm &&
          this.isLuffyFighter() &&
          (this.isGear3Active() || ((this.spec.id as string) === 'luffy_post_ts' && this.formIndex === 1));
        if (isGear3StormUlt) {
          if (
            atk.elapsed >= atk.startupSec &&
            atk.elapsed < atk.startupSec + atk.activeSec &&
            atk.elapsed - (atk.lastStormTraumaTime ?? atk.startupSec - 0.18) >= 0.18
          ) {
            atk.lastStormTraumaTime = atk.elapsed;
            this.cb.onCameraTrauma(0.28);
          }
          if (atk.elapsed >= atk.startupSec + atk.activeSec && !atk.gatlingFinisherTriggered) {
            atk.gatlingFinisherTriggered = true;
            this.elasticLimbs?.gatlingPool.triggerFinisherPunch(16.0, 12.5);
            this.getForwardVector(_fwd);
            _tmpCrack.copy(this.position).addScaledVector(_fwd, 6.0);
            _tmpCrack.y = 0;
            if (Math.hypot(_tmpCrack.x, _tmpCrack.z) <= getActiveArenaRadius() - 1.2) {
              const g3UltHex = this.isPreTimeskipLuffy() ? 0xf8fafc : 0x9333ea;
              this.cb.onGroundImpact?.(_tmpCrack, 9.0, g3UltHex);
              vfx.spawnShockwave(_tmpCrack, g3UltHex, 1.4, 13.5, 0.52);
              vfx.spawnGear3ColossalImpact(
                _tmpCrack,
                this.facingYaw,
                !this.isPreTimeskipLuffy(),
                Boolean(atk.burn),
                true
              );
            }
            this.cb.onCameraTrauma(0.65);
            this.sound.playFinisherBoom();
          }
        }

        // Ground impact crack decal on heavy slams / Ultimates / Meteor Dives!
        const isG5BajrangUltCheck =
          atk.isUltimate &&
          this.isLuffyFighter() &&
          (this.isGear5Active() || atk.skillSpec?.type === 'gear5_bajrang_sky_ult');
        const slamReady = isG5BajrangUltCheck
          ? atk.diveExecuted && atk.elapsed >= atk.startupSec + 0.3
          : isBoundmanKKGSkyUlt
            ? atk.diveExecuted && atk.elapsed >= atk.startupSec + 0.26
            : atk.motionStyle === 'sky_meteor_drop'
              ? atk.diveExecuted && this.position.y <= 1.2
              : atk.elapsed >= atk.startupSec;
        if (atk.groundSlam && !atk.groundSlamTriggered && slamReady) {
          atk.groundSlamTriggered = true;
          const isG5BajrangUlt = isG5BajrangUltCheck;
          this.getForwardVector(_fwd);
          if ((isG5BajrangUlt || isBoundmanKKGSkyUlt) && atk.remoteImpactPos) {
            _tmpCrack.copy(atk.remoteImpactPos);
          } else {
            _tmpCrack
              .copy(this.position)
              .addScaledVector(
                _fwd,
                isG5BajrangUlt
                  ? 4.5
                  : atk.motionStyle === 'sky_meteor_drop'
                    ? 1.1
                    : atk.isUltimate
                      ? 3.0
                      : 2.3
              );
          }
          _tmpCrack.y = 0;
          if (Math.hypot(_tmpCrack.x, _tmpCrack.z) <= getActiveArenaRadius() - 1.2) {
            const isGiantMove =
              atk.isUltimate ||
              atk.motionStyle === 'thumb_blow_giant' ||
              atk.motionStyle === 'giant_leg_axe';
            const crackScale = isG5BajrangUlt
              ? 16.0
              : isBoundmanKKGSkyUlt
                ? 12.0
                : atk.isUltimate
                  ? 9.2
                  : isGiantMove
                    ? 6.4
                    : 4.6;
            const shockwaveRadius = isG5BajrangUlt ? 23.5 : crackScale * 1.45;
            const slamHex = isG5BajrangUlt
              ? 0xfef08a
              : isBoundmanKKGSkyUlt
                ? 0xdc2626
                : this.getFormAccentHex();
            this.cb.onGroundImpact?.(_tmpCrack, crackScale, slamHex, !!atk.drawn);
            if (this.isLuffyFighter() && this.isGear3Active()) {
              vfx.spawnGear3ColossalImpact(
                _tmpCrack,
                this.facingYaw,
                !this.isPreTimeskipLuffy(),
                Boolean(atk.burn),
                Boolean(atk.isUltimate)
              );
            }
            vfx.spawnShockwave(
              _tmpCrack,
              slamHex,
              isG5BajrangUlt ? 1.8 : 1.15,
              shockwaveRadius,
              isG5BajrangUlt ? 0.62 : 0.42
            );
            vfx.spawnPlasmaDome(
              _tmpCrack,
              slamHex,
              0xffffff,
              0.9,
              isG5BajrangUlt ? 12.5 : atk.isUltimate ? 7.8 : isGiantMove ? 5.8 : 4.4,
              isG5BajrangUlt ? 0.65 : atk.isUltimate ? 0.48 : 0.34
            );
            vfx.spawnRockDebris(
              _tmpCrack,
              isG5BajrangUlt ? 22 : atk.isUltimate ? 14 : isGiantMove ? 10 : 7,
              slamHex,
              isG5BajrangUlt ? 1.8 : atk.isUltimate ? 1.35 : 1.05
            );
            if (atk.isUltimate) {
              vfx.spawnEnergyPillar(
                _tmpCrack,
                slamHex,
                isG5BajrangUlt ? 5.2 : 2.8,
                isG5BajrangUlt ? 38 : 22,
                isG5BajrangUlt ? 1.05 : 0.65
              );
            }
            if ((this.spec.id as string) === 'loki_elbaf') {
              vfx.spawnLokiYggdrasilSlam(
                _tmpCrack,
                Math.max(9.8, atk.range * 0.92),
                slamHex,
                0xfacc15,
                atk.isUltimate
              );
              this.sound.playFinisherBoom();
              this.cb.onCameraTrauma(atk.isUltimate ? 0.9 : 0.62);
              if (atk.isUltimate) {
                this.cb.onImpactFrame('bw', 90);
              }
            }
            if (isG5BajrangUlt) {
              this.cb.onCameraTrauma(0.95);
              this.cb.onImpactFrame('bw', 110);
            }
          }
        }

        }

        if (atk.limbStretch !== 'none' && !this.elasticLimbs) {
          if (
            atk.elapsed >= atk.startupSec &&
            atk.elapsed <= atk.startupSec + atk.activeSec
          ) {
            const p = (atk.elapsed - atk.startupSec) / atk.activeSec;
            const ext =
              1 + Math.sin(p * Math.PI) * (this.formIndex >= 2 ? 3.8 : 4.4);
            this.rig.setLimbStretch(atk.limbStretch, ext);
          } else {
            this.rig.setLimbStretch('none', 1);
          }
        }

        const drag =
          atk.motionStyle === 'thunder_bagua_blitz' || atk.motionStyle === 'rocket_slingshot'
            ? 4.2
            : 8.0;
        this.velocity.x *= Math.exp(-drag * dt);
        this.velocity.z *= Math.exp(-drag * dt);

        if (atk.elapsed >= total) {
          this.rig.setLimbStretch('none', 1);
          this.activeAttack = null;
          this.state = this.isGrounded ? 'idle' : 'jump';
        }
      } else {
        this.state = 'idle';
      }
    } else if (
      this.state === 'transform' ||
      this.state === 'hitstun' ||
      this.state === 'launched' ||
      this.state === 'knockdown' ||
      this.state === 'ringout'
    ) {
      this.stateTimer -= dt;
      this.velocity.x *= Math.exp(-4.5 * dt);
      this.velocity.z *= Math.exp(-4.5 * dt);
      if (this.stateTimer <= 0) {
        this.state = this.isGrounded ? 'idle' : 'jump';
      }
    } else if (this.state === 'guard' || this.state === 'perfect_guard') {
      this.faceTarget(this.aimDirector ? this.aimDirector(0) : opponent.position);
      this.velocity.x *= Math.exp(-12 * dt);
      this.velocity.z *= Math.exp(-12 * dt);
      this.stamina = Math.max(0, this.stamina - 4 * dt);
      if (this.stamina <= 0) {
        this.state = 'idle';
      }
    } else if (this.state === 'ko') {
      this.velocity.x *= Math.exp(-4 * dt);
      this.velocity.z *= Math.exp(-4 * dt);
    } else {
      if (moveInput.lengthSq() > 0.01) {
        _tmpDir.copy(moveInput).normalize();
        const accel = this.isGrounded ? 18 : 9;
        this.velocity.x = THREE.MathUtils.damp(
          this.velocity.x,
          _tmpDir.x * moveSpeed,
          accel,
          dt
        );
        this.velocity.z = THREE.MathUtils.damp(
          this.velocity.z,
          _tmpDir.z * moveSpeed,
          accel,
          dt
        );
        const targetYaw = Math.atan2(_tmpDir.x, _tmpDir.z);
        this.dampFacingYaw(targetYaw, this.isMobaHero ? 0.055 : 0.11, dt);
        const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
        if (this.isGrounded) this.state = 'move';
        this.walkCycle += horizSpeed * dt * 1.02;
      } else {
        this.velocity.x *= Math.exp(-12 * dt);
        this.velocity.z *= Math.exp(-12 * dt);
        const coastSpeed = Math.hypot(this.velocity.x, this.velocity.z);
        if (this.isGrounded) {
          if (coastSpeed > 1.35) {
            this.state = 'move';
            this.walkCycle += coastSpeed * dt * 1.02;
          } else {
            this.state = 'idle';
            if (showcaseYaw !== undefined) {
              this.facingYaw = showcaseYaw;
              this.yawDampState.yaw = showcaseYaw;
              if (this.yawDampState.__damp) {
                this.yawDampState.__damp.velocity_yaw = 0;
              }
            } else if (!this.aimDirector) {
              const dx = opponent.position.x - this.position.x;
              const dz = opponent.position.z - this.position.z;
              if (dx * dx + dz * dz > 0.01) {
                this.dampFacingYaw(Math.atan2(dx, dz), 0.09, dt);
              }
            }
          }
        }
      }
    }

    const distFromCenter = Math.hypot(this.position.x, this.position.z);
    const overIsland = distFromCenter <= getActiveArenaRadius() + 0.35;

    const GRAVITY = 34;
    const isBajrangHoverPhase =
      this.state === 'ultimate' &&
      this.activeAttack?.skillSpec?.type === 'gear5_bajrang_sky_ult' &&
      this.activeAttack.elapsed < this.activeAttack.startupSec + 0.34;
    const inSkyMeteorAscent =
      (this.state === 'skill' || this.state === 'ultimate') &&
      this.activeAttack?.motionStyle === 'sky_meteor_drop' &&
      !this.activeAttack.diveExecuted &&
      this.activeAttack.elapsed < this.activeAttack.startupSec;
    const effGravity = isBajrangHoverPhase
      ? this.activeAttack!.elapsed < 0.4
        ? GRAVITY * 0.24
        : 0
      : inSkyMeteorAscent
        ? GRAVITY * 0.35
        : GRAVITY;
    if (this.rootSec>0 || this.toss.active) this.velocity.x=this.velocity.z=0;
    const kitAirborne = this.stepKitMove(dt);
    this.trackChains();
    if (!kitAirborne) this.velocity.y -= effGravity * dt;
    this.position.addScaledVector(this.velocity, dt);
    if (this.toss.active) {
      const landed=this.toss.update(dt);
      this.position.y=this.toss.y;
      this.velocity.y=0;
      if(landed){
        this.squashX=1.24;this.squashY=.76;
        this.vfx.spawnShockwave(_tmpImpact.copy(this.rig.root.position).setY(this.rig.root.position.y+.1),0xe8dcc4,.4,3.2,.28);
      }
    }
    if (isBajrangHoverPhase && this.position.y > 12.4) {
      this.position.y = 12.4;
      this.velocity.y = Math.min(this.velocity.y, 0.15);
    }

    const isBoundman =
      this.isLuffyFighter() &&
      this.isGear4Active() &&
      this.subMode === 'boundman';

    if (overIsland && this.position.y <= 0) {
      this.position.y = 0;
      if (!this.wasGrounded && this.velocity.y < -6) {
        this.squashX = 1.2;
        this.squashY = 0.8;
        this.vfx.spawnShockwave(this.position, 0xd6d3d1, 0.4, 2.5, 0.22);
        if (this.velocity.y < -15) {
          this.cb.onGroundImpact?.(this.position, 3.8, this.getFormAccentHex());
        }
      }
      this.velocity.y = isBoundman && this.state !== 'ko' ? 5.2 : 0;
      this.airJumpsLeft = this.getMaxAirJumps();
      if (this.state === 'jump') this.state = 'idle';
    }
    this.wasGrounded = this.isGrounded;
    if (!this.wasGroundedLastFrame && this.isGrounded) {
      this.landingSettleTimer = 0.16;
      const rightX = Math.cos(this.facingYaw);
      const rightZ = -Math.sin(this.facingYaw);
      for (let dIdx = 0; dIdx < 2; dIdx++) {
        const sideSign = dIdx === 0 ? -1 : 1;
        _tmpAuraPos.set(
          this.position.x + rightX * sideSign * 0.24,
          0.08,
          this.position.z + rightZ * sideSign * 0.24
        );
        _tmpAuraVel.set(rightX * sideSign * 0.85, 0.45, rightZ * sideSign * 0.85);
        this.vfx.spawnSprite('cloud', _tmpAuraPos, _landingDustOpts);
      }
    }
    this.wasGroundedLastFrame = this.isGrounded;
    if (this.landingSettleTimer > 0) {
      this.landingSettleTimer = Math.max(0, this.landingSettleTimer - dt);
    }

    if (this.isGrounded && (this.state === 'move' || this.state === 'dash')) {
      const curHorizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (this.isGear5Active() && curHorizSpeed > 2.8) {
        const wheelStep = Math.floor((this.walkCycle * 1.6) / Math.PI);
        if (wheelStep !== this.prevGear5WheelStep) {
          this.prevGear5WheelStep = wheelStep;
          const footSide = (wheelStep & 1) === 0 ? -1 : 1;
          const rightX = Math.cos(this.facingYaw);
          const rightZ = -Math.sin(this.facingYaw);
          const fwdX = Math.sin(this.facingYaw);
          const fwdZ = Math.cos(this.facingYaw);
          _tmpAuraPos.set(
            this.position.x + rightX * footSide * 0.26 - fwdX * 0.34,
            0.22,
            this.position.z + rightZ * footSide * 0.26 - fwdZ * 0.34
          );
          _tmpAuraVel.set(-fwdX * 1.15, 0.58, -fwdZ * 1.15);
          this.vfx.spawnSprite('cloud', _tmpAuraPos, _gear5WheelDustOpts);
        }
      } else if (this.state === 'move' && curHorizSpeed > 3.8) {
        const halfStride = Math.floor(this.walkCycle / Math.PI);
        if (halfStride !== this.prevFootstepHalfStride) {
          this.prevFootstepHalfStride = halfStride;
          const footSide = (halfStride & 1) === 0 ? -1 : 1;
          const rightX = Math.cos(this.facingYaw);
          const rightZ = -Math.sin(this.facingYaw);
          const fwdX = Math.sin(this.facingYaw);
          const fwdZ = Math.cos(this.facingYaw);
          _tmpAuraPos.set(
            this.position.x + rightX * footSide * 0.22 - fwdX * 0.26,
            0.08,
            this.position.z + rightZ * footSide * 0.22 - fwdZ * 0.26
          );
          _tmpAuraVel.set(-fwdX * 0.9, 0.42, -fwdZ * 0.9);
          this.vfx.spawnSprite('cloud', _tmpAuraPos, _footstepDustOpts);
        }
      }
    }

    const isGear5 = this.isLuffyFighter() && this.isGear5Active();
    const g5Elastic = isGear5 ? Math.sin(elapsed * 9) * 0.05 : 0;
    this.squashX = THREE.MathUtils.damp(this.squashX, 1 + g5Elastic, 12, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1 - g5Elastic, 12, dt);
    this.syncScale();

    // Continuous Gear 2 Sleek Rising Anime Steam Wisps (around shoulders, torso sides, forearms, & calves — never blocking his face!)
    const isGear2 = this.isLuffyFighter() && this.isGear2Active() && this.state !== 'ko';
    if (isGear2) {
      const steamInterval =
        this.state === 'attack' || this.state === 'skill' || this.state === 'dash'
          ? 0.045
          : 0.068;
      this.gear2SteamTick += dt;
      if (this.gear2SteamTick >= steamInterval) {
        this.gear2SteamTick = 0;
        const puffCount = this.state === 'idle' ? 2 : 3;
        const backAng = Math.atan2(-Math.cos(this.facingYaw), -Math.sin(this.facingYaw));
        for (let pIdx = 0; pIdx < puffCount; pIdx++) {
          const sideBias =
            ((pIdx / Math.max(1, puffCount - 1)) - 0.5) * Math.PI * 1.25 +
            (Math.random() - 0.5) * 0.52;
          const ang = backAng + sideBias;
          const rDist = 0.28 + Math.random() * 0.2;
          _tmpAuraPos.set(
            this.position.x + Math.cos(ang) * rDist,
            this.position.y + 0.42 + Math.random() * 1.06,
            this.position.z + Math.sin(ang) * rDist
          );
          this.vfx.spawnSprite('cloud', _tmpAuraPos, {
            color: pIdx % 2 === 0 ? 0xffffff : 0xffccd8,
            startScale: 0.14 + Math.random() * 0.09,
            endScale: 0.42 + Math.random() * 0.18,
            maxLife: 0.4,
            vel: _tmpAuraVel.set(
              Math.cos(ang) * 0.45,
              2.7 + Math.random() * 1.3,
              Math.sin(ang) * 0.45
            ),
            opacity: 0.3 + Math.random() * 0.12,
          });
        }
      }
    }

    if (this.transformBurstTimer > 0) {
      this.transformBurstTimer = Math.max(0, this.transformBurstTimer - dt);
    }

    // Ambient Form OR Crisis Awakening ("THỨC TỈNH") Battle Aura (zero-GC scratch vectors)!
    if ((this.formIndex > 0 || this.isAwakened) && this.state !== 'ko') {
      this.auraTick += dt;
      if (this.auraTick >= 0.11) {
        this.auraTick = 0;
        _tmpAuraPos.set(
          this.position.x + (Math.random() - 0.5) * 1.5,
          this.position.y + 0.5 + Math.random() * 1.9,
          this.position.z + (Math.random() - 0.5) * 1.5
        );
        if (this.isPreTimeskipLuffy()) {
          if (!isGear2) {
            this.vfx.spawnSprite('cloud', _tmpAuraPos, {
              color: 0xffffff,
              startScale: 0.52,
              endScale: 1.45,
              maxLife: 0.4,
              vel: _tmpAuraVel.set(0, 2.3, 0),
              opacity: 0.62,
            });
          }
        } else if (this.isAwakened && this.formIndex === 0) {
          this.vfx.spawnSprite('fire', _tmpAuraPos, {
            color: this.desperationReady ? 0xef4444 : 0xfbbf24,
            startScale: 0.78,
            endScale: 0.22,
            maxLife: 0.32,
            vel: _tmpAuraVel.set(0, 3.2, 0),
            opacity: 0.85,
          });
        } else if (this.isLuffyFighter() && this.isGear2Active()) {
          this.vfx.spawnSprite('fire', _tmpAuraPos, {
            color: 0xfdba74,
            startScale: 0.52,
            endScale: 0.2,
            maxLife: 0.28,
            vel: _tmpAuraVel.set(0, 2.8, 0),
            opacity: 0.68,
          });
        } else if (this.isLuffyFighter() && this.isGear5Active()) {
          if (Math.random() < 0.55) {
            this.vfx.spawnSprite('cloud', _tmpAuraPos, {
              color: 0xffffff,
              startScale: 0.48,
              endScale: 1.32,
              maxLife: 0.44,
              vel: _tmpAuraVel.set(0, 2.2, 0),
              opacity: 0.44,
            });
          }
        } else if (this.isKaidoDragonActive()) {
          this.vfx.spawnSprite('cloud', _tmpAuraPos, {
            color: 0xf97316,
            startScale: 0.72,
            endScale: 1.75,
            maxLife: 0.42,
            vel: _tmpAuraVel.set(0, 2.4, 0),
            opacity: 0.78,
          });
          this.vfx.spawn3DLightningArcs(this.position, 1, 0x0284c7, 0.75);
        } else if (this.isKaidoHybridActive()) {
          this.vfx.spawn3DLightningArcs(
            this.position,
            2,
            Math.random() < 0.5 ? 0x9333ea : 0xdc2626,
            0.84
          );
        } else if (this.isKaidoFlameDragonActive()) {
          this.vfx.spawnSprite('fire', _tmpAuraPos, {
            color: 0xea580c,
            startScale: 1.05,
            endScale: 0.32,
            maxLife: 0.34,
            vel: _tmpAuraVel.set(0, 3.6, 0),
          });
          this.vfx.spawn3DLightningArcs(this.position, 1, 0xf59e0b, 0.85);
        } else if (
          (((this.spec.id as string) === 'zoro' || (this.spec.id as string) === 'zoro_pre_ts') && this.formIndex >= 1) ||
          (this.isLuffyFighter() && this.getLuffyVisualFormTier() >= 2)
        ) {
          this.vfx.spawn3DLightningArcs(
            this.position,
            1,
            this.getFormAccentHex(),
            0.68
          );
        } else if (this.isSanjiFighter() && this.formIndex >= 1) {
          this.vfx.spawnSprite('fire', _tmpAuraPos, {
            color: this.formIndex === 2 ? 0x38bdf8 : 0xf97316,
            startScale: 0.85,
            endScale: 0.25,
            maxLife: 0.28,
            vel: _tmpAuraVel.set(0, 3.0, 0),
          });
        }
      }
    }

    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.facingYaw;
    this.rig.contactShadow.position.y = overIsland ? -this.position.y + 0.025 : -99;
    const shadowScale = THREE.MathUtils.clamp(1 - this.position.y * 0.06, 0.35, 1.15);
    this.rig.contactShadow.scale.setScalar(
      shadowScale * this.currentForm.multipliers.scale
    );

    // Critically-damped forward sprint/dash lean & aerial/turn banking (`maath/easing`)
    const safeLeanDt = dt > 0 ? Math.min(0.05, dt) : 0;
    let targetLeanPitch = 0;
    let targetLeanRoll = 0;
    if (safeLeanDt > 0) {
      let yawDelta = this.facingYaw - this.prevLeanYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      const yawRate =
        Math.abs(yawDelta) > 2.2 ? 0 : THREE.MathUtils.clamp(yawDelta / safeLeanDt, -14, 14);
      this.prevLeanYaw = this.facingYaw;

      const allowLocomotionTilt =
        showcaseYaw === undefined &&
        (this.state === 'move' ||
          this.state === 'dash' ||
          this.state === 'jump' ||
          (!this.isGrounded && this.state === 'idle'));

      if (allowLocomotionTilt) {
        const sinY = Math.sin(this.facingYaw);
        const cosY = Math.cos(this.facingYaw);
        const localVelZ = this.velocity.x * sinY + this.velocity.z * cosY;
        const localVelX = this.velocity.x * cosY - this.velocity.z * sinY;

        if (this.state === 'dash') {
          targetLeanPitch = 0.18;
        } else if (this.state === 'move') {
          targetLeanPitch = THREE.MathUtils.clamp(localVelZ / 16, -0.08, 1) * 0.14;
        } else if (!this.isGrounded) {
          targetLeanPitch =
            THREE.MathUtils.clamp(localVelZ / 18, -0.5, 1) * 0.13 +
            THREE.MathUtils.clamp(-this.velocity.y / 26, -0.1, 0.11);
        }

        const turnBank = THREE.MathUtils.clamp(-yawRate * 0.028, -0.13, 0.13);
        const strafeBank = THREE.MathUtils.clamp(
          -localVelX * (this.isGrounded ? 0.011 : 0.017),
          -0.16,
          0.16
        );
        targetLeanRoll = THREE.MathUtils.clamp(turnBank + strafeBank, -0.21, 0.21);
      }

      if (showcaseYaw === undefined && this.landingSettleTimer > 0 && this.state !== 'ko') {
        targetLeanPitch += Math.sin((this.landingSettleTimer / 0.16) * Math.PI) * 0.09;
      }

      damp(
        this.motionLean,
        'pitch',
        targetLeanPitch,
        this.state === 'dash' ? 0.085 : 0.135,
        safeLeanDt,
        Infinity,
        undefined,
        0.0005
      );
      damp(
        this.motionLean,
        'roll',
        targetLeanRoll,
        this.isGrounded ? 0.13 : 0.105,
        safeLeanDt,
        Infinity,
        undefined,
        0.0005
      );
    }

    this.reaction.update(dt,this.facingYaw);
    // a struck body hangs for a heartbeat before it goes on; an attack of its own is never slowed
    const poseDt=this.activeAttack ? dt : dt*this.reaction.pace;
    if (this.customUniversal) {
      const atk = this.activeAttack;
      const atkProgress = this.computePhaseLockedAttackProgress(atk);
      const isSword = this.isSwordFighter();
      const isKicker = HERO_STROKES[this.spec.id][0] === 'kick';
      const sanjiFlameTier = this.isSanjiFighter()
        ? this.formIndex >= 2 || this.currentForm.id.includes('ifrit')
          ? 2
          : this.formIndex === 1 || this.currentForm.id.includes('diable') || this.isAwakened
            ? 1
            : 0
        : 0;
      const isBoundmanAttackSync =
        this.isLuffyFighter() &&
        this.isGear4Active() &&
        this.subMode === 'boundman' &&
        atk !== null &&
        (this.state === 'attack' || this.state === 'skill' || this.state === 'ultimate') &&
        !atk.isGatlingStorm;
      if (isBoundmanAttackSync && atk) {
        if (atk.elapsed < atk.startupSec) {
          const compU = THREE.MathUtils.clamp(
            atk.elapsed / Math.max(0.03, atk.startupSec),
            0,
            1
          );
          this.customUniversal.container.rotation.x = this.motionLean.pitch - 0.16 * compU;
          this.customUniversal.container.rotation.y = -(atk.strikeSide ?? 1) * 0.24 * compU;
          this.customUniversal.container.position.z = -0.18 * compU;
          this.customUniversal.container.position.y = -0.08 * compU;
          this.squashX = 1.0 + 0.16 * compU;
          this.squashY = 1.0 - 0.1 * compU;
        } else if (atk.elapsed < atk.startupSec + atk.activeSec) {
          const actU = THREE.MathUtils.clamp(
            (atk.elapsed - atk.startupSec) / Math.max(0.04, atk.activeSec),
            0,
            1
          );
          const thrust = 1 - Math.pow(1 - Math.min(1, actU * 2.4), 4);
          this.customUniversal.container.rotation.x = this.motionLean.pitch + 0.22 * thrust;
          this.customUniversal.container.rotation.y = (atk.strikeSide ?? 1) * 0.26 * thrust;
          this.customUniversal.container.position.z = 0.28 * thrust;
          this.customUniversal.container.position.y = 0.08 * Math.sin(actU * Math.PI);
        } else {
          const recDamp = 1 - Math.exp(-16 * dt);
          this.customUniversal.container.rotation.x = this.motionLean.pitch;
          this.customUniversal.container.rotation.y = THREE.MathUtils.lerp(
            this.customUniversal.container.rotation.y,
            0,
            recDamp
          );
          this.customUniversal.container.position.y = THREE.MathUtils.lerp(
            this.customUniversal.container.position.y,
            0,
            recDamp
          );
          this.customUniversal.container.position.z = THREE.MathUtils.lerp(
            this.customUniversal.container.position.z,
            0,
            recDamp
          );
        }
      } else {
        const restDamp = 1 - Math.exp(-18 * dt);
        this.customUniversal.container.rotation.x = this.motionLean.pitch;
        this.customUniversal.container.rotation.y = THREE.MathUtils.lerp(
          this.customUniversal.container.rotation.y,
          0,
          restDamp
        );
        this.customUniversal.container.position.y = THREE.MathUtils.lerp(
          this.customUniversal.container.position.y,
          0,
          restDamp
        );
        this.customUniversal.container.position.z = THREE.MathUtils.lerp(
          this.customUniversal.container.position.z,
          0,
          restDamp
        );
      }
      this.customUniversal.container.rotation.z = this.motionLean.roll;
      if (atk) {
        this.motionStyleQueryOpts.isSkillOrUlt = atk.isSkill || atk.isUltimate;
        this.motionStyleQueryOpts.isSword = isSword;
        this.motionStyleQueryOpts.isKicker = isKicker;
        this.motionStyleQueryOpts.isUlt = atk.isUltimate;
        this.universalMotionOpts.motionStyle = resolveMotionStyle(
          atk.motionStyle,
          this.motionStyleQueryOpts
        );
        this.universalMotionOpts.inStartup = atk.targeted && !atk.isGatlingStorm ? atkProgress<.26 : atk.mouseRoute ? atkProgress<.28 : atk.elapsed < atk.startupSec;
      } else {
        this.universalMotionOpts.motionStyle = 'standard';
        this.universalMotionOpts.inStartup = false;
      }
      this.universalMotionOpts.chainVariant=atk?.chainVariant;
      this.universalMotionOpts.chainFinish=!!atk?.mouseRoute && atk.elasticBeat===(atk.totalHits??1)-1;
      const curHorizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      const refMoveSpeed = Math.max(4, moveSpeed);
      this.universalMotionOpts.isGear2 = isGear2;
      this.universalMotionOpts.isSword = isSword;
      this.universalMotionOpts.isKicker = isKicker;
      this.universalMotionOpts.sanjiFlameTier = sanjiFlameTier;
      this.universalMotionOpts.moveSpeedRatio = THREE.MathUtils.clamp(
        curHorizSpeed / refMoveSpeed,
        0,
        1.45
      );
      this.universalMotionOpts.gear5Emote = this.isGear5Active()
        ? this.gear5ShowcaseEmote
        : null;
      this.universalMotionOpts.inShowcase = showcaseYaw !== undefined;

      const gesture=this.gesture>0, ward=!atk && !!this.stepStatus?.g;
      if(gesture){
        this.universalMotionOpts.motionStyle='combo_uppercut';
        this.universalMotionOpts.inStartup=this.gesture>.31;
      }
      this.customUniversal.update(
        poseDt,
        elapsed,
        ward?'guard':gesture?'skill':this.state,
        this.walkCycle,
        gesture?1-this.gesture/.42:atkProgress,
        isGear5,
        atk?.strikeSide ?? 1,
        this.universalMotionOpts
      );
      this.secondaryMotion.update(
        dt,
        this.velocity,
        this.facingYaw,
        elapsed,
        this.computeSecondaryAuraIntensity()
      );
    } else if (this.customVrm) {
      const atk = this.activeAttack;
      const atkProgress = this.computePhaseLockedAttackProgress(atk);
      this.customVrm.container.rotation.z = this.state === 'ko' ? 0 : this.motionLean.roll;
      this.customVrm.update(
        dt,
        elapsed,
        this.state,
        this.walkCycle,
        atkProgress,
        atk?.strikeSide ?? 1
      );
      this.secondaryMotion.update(
        dt,
        this.velocity,
        this.facingYaw,
        elapsed,
        this.computeSecondaryAuraIntensity()
      );
    } else {
      this.animatePose(dt, elapsed);
      this.rig.updateAccessories(dt, elapsed, this.formIndex, this.subMode);
      if (this.rig.lokiNidhogg && this.rig.lokiNidhogg.root.visible) {
        const roaring = this.state === 'skill' || this.state === 'ultimate' || this.state === 'transform';
        this.rig.lokiNidhogg.update(dt, elapsed, roaring);
      }
    }
    // Visual recoil only. Leave the simulation position and aim unchanged.
    const give=this.state==='ko' ? 0 : 1;
    const stunned=this.stunRemaining>0 && this.hp>0;
    const sway=stunned?Math.min(1,this.stunRemaining*6):0;
    this.rig.root.rotation.set(this.reaction.pitch*give+sway*(.09+.05*Math.sin(elapsed*13)),
      this.facingYaw+this.reaction.twist*give,this.reaction.roll*give+sway*.095*Math.sin(elapsed*10),'YXZ');
    if(this.toss.active)this.poseToss();
    if(stunned || this.stunCrown.mesh.visible){
      const head=this.customUniversal?this.customUniversal.strikeNodes?.head:this.customVrm?
        this.customVrm.vrm.humanoid?.getNormalizedBoneNode('head'):this.rig.bodyPivot.visible?this.rig.head:undefined;
      this.stunCrown.update(dt,this.stunRemaining,this.getRenderedWorldHeight(),head);
    }
    if (this.activeAttack?.skillSpec?.type === 'black_mamba_sky_rain' && this.activeAttack.remoteImpactPos) {
      this.elasticLimbs?.gatlingPool.aimRain(this.activeAttack.remoteImpactPos, this.activeAttack.range + (this.isMobaHero ? 1.5 : 0));
    } else if (this.elasticLimbs && this.activeAttack?.isGatlingStorm && !this.activeAttack.targeted) {
      this.elasticLimbs.gatlingPool.reachTo(this.barrageReach / Math.max(0.1, this.elasticLimbs.group.scale.z));
    }
    if (this.elasticLimbs) this.elasticLimbs.plain = !!this.activeAttack?.drawn;
    this.elasticLimbs?.update(dt, elapsed, this.activeAttack?.targeted && this.activeAttack.isGatlingStorm ? undefined : this.lastOpponentDist);
    const strike = this.activeAttack;
    // A dragon has no hands for the club.
    if(this.spec.id==='kaido' && strike?.targeted?.cast.spec.motion==='flight' && !(strike.targeted.plan && this.formIndex%2)){
      this.swingSlamClub(strike);
    }else this.hideSlamClub();
    if (strike?.targeted && this.rig.root.visible && (strike.targeted.plan || strike.targeted.heldMs!==undefined)) {
      const {cast,ground,heldMs,enemy}=strike.targeted;
      this.vfx.stepArt.strike(cast,this.stepHero(ground,!!enemy,false),strike.elapsed,heldMs,!!strike.drawn);
    } else if (strike?.targeted && !strike.isGatlingStorm && !strike.drawn && this.rig.root.visible) {
      const {cast,ground}=strike.targeted;
      this.vfx.ultimateArt.sync(cast,this.spec.id,this.formIndex,this.getFormSyncProfile(),
        ground,strike.elapsed,this.slamClub?.visible
          ? this.slamClub.localToWorld(_tmpImpact.set(0,2.85,0))
          : this.sampleStrikeSource(strike,this.castAimYaw,this.getRenderedWorldHeight()),
        this.vfx.reducedStrikeFx,this.elasticLimbs?.strikeTip);
    }
    if (!strike || strike.targeted || !this.rig.root.visible) {
      this.windupAttack = null;
    } else if (emitApex || comboBeat >= 0) {
      this.emitStrikeEffects(strike, aimPos, emitApex, comboBeat);
    } else if (this.windupAttack !== strike && !strike.strikeApexVfxFired && strike.elapsed >= strike.startupSec*.58) {
      this.windupAttack = strike;
      const yaw = this.aimDirector ? this.castAimYaw : this.facingYaw;
      this.windupSource.copy(this.sampleStrikeSource(strike, yaw, this.getRenderedWorldHeight()));
    }
    if (this.isPreTimeskipLuffy() && this.elasticLimbs?.isStretching) {
      this.sanitizePreTsLuffyElasticMaterials();
    }
    this.updateFamiliars(dt, elapsed);
    this.formAuraCtx.formIndex = this.formIndex;
    this.formAuraCtx.formId = this.currentForm.id;
    this.formAuraCtx.isAwakened = this.isAwakened;
    this.formAuraCtx.subMode = this.subMode;
    this.formAuraCtx.state = this.state;
    this.formAuraCtx.renderedHeight = this.getRenderedWorldHeight();
    this.formAuraCtx.transformFlash = Math.min(1, this.transformBurstTimer);
    this.formAuraCtx.mobaForms = this.isMobaHero;
    this.formAuraRig.update(dt, elapsed, this.formAuraCtx);
  }

  private readonly strikeSource = new THREE.Vector3();
  private readonly windupSource = new THREE.Vector3();
  private windupAttack: ActiveAttackData | null = null;

  private sampleStrikeSource(atk: ActiveAttackData, yaw: number, height: number): THREE.Vector3 {
    const out = this.strikeSource;
    const tip = this.elasticLimbs?.strikeTip;
    const left = atk.limbStretch === 'leftArm' || atk.limbStretch === 'leftLeg' || atk.strikeSide === -1;
    const kick = (HERO_STROKES[this.spec.id][0] === 'kick' && !atk.motionStyle.startsWith('beam_cast')) ||
      atk.motionStyle.includes('kick') || atk.motionStyle === 'giant_leg_axe' ||
      atk.limbStretch === 'rightLeg' || atk.limbStretch === 'leftLeg';
    const lokiDragon=this.spec.id==='loki_elbaf' && this.formIndex===3;
    if(lokiDragon && !this.customUniversal && this.rig.lokiNidhogg?.root.visible)
      return this.rig.lokiNidhogg.headGroup.localToWorld(out.set(0,0,.85));
    const dragon = lokiDragon || this.isKaidoDragonActive() || this.isKaidoFlameDragonActive();
    const key = dragon ? 'head' : kick ? (left ? 'lFoot' : 'rFoot') : (left ? 'lHand' : 'rHand');
    let node: THREE.Object3D | null | undefined = tip;
    if (!node) {
      if (this.customUniversal) node = this.customUniversal.strikeNodes?.[key];
      else if (this.customVrm) {
        const bone = dragon ? 'head' : kick ? (left ? 'leftFoot' : 'rightFoot') : (left ? 'leftHand' : 'rightHand');
        node = this.customVrm.vrm.humanoid?.getNormalizedBoneNode(bone);
      } else if (this.rig.bodyPivot.visible) {
        node = key === 'head' ? this.rig.head : this.rig.strikeNodes[key];
      }
    }
    if (node) {
      node.getWorldPosition(out);
      // Unskinned imports sometimes expose a zeroed helper or a bone in model units.
      const d2 = out.distanceToSquared(this.position);
      const limit = tip ? Math.max(32, atk.range*1.5) : height*1.55;
      if (d2 > .0025 && d2 < limit*limit && out.y >= this.position.y-.12) return out;
    }
    const side = (atk.strikeSide ?? 1)*.085*height;
    const reach = .4*height;
    return out.set(this.position.x + Math.sin(yaw)*reach + Math.cos(yaw)*side,
      this.position.y + height*(kick ? .36 : .52),
      this.position.z + Math.cos(yaw)*reach - Math.sin(yaw)*side);
  }

  private hideSlamClub(){
    if(!this.slamClub?.visible)return;
    this.slamClub.visible=false;
    if(this.rig.kanabo)this.rig.kanabo.visible=true;
  }

  private swingSlamClub(atk:ActiveAttackData){
    const weapon=this.rig.kanabo;
    if(!weapon)return;
    // Use the existing spiked club even when an imported rig replaces the body.
    if(!this.slamClub){
      this.slamClub=weapon.clone();
      this.rig.root.add(this.slamClub);
    }
    const club=this.slamClub;
    weapon.visible=false;
    club.visible=true;
    const spin=atk.targeted!.cast.spec.travel==='spin';
    const progress=atk.elapsed/atk.targeted!.cast.spec.windup;
    if(spin)this.rig.root.rotation.y+=clubSpinYaw(progress);
    const hand=this.sampleStrikeSource(atk,this.rig.root.rotation.y,this.getRenderedWorldHeight());
    this.rig.root.worldToLocal(club.position.copy(hand));
    const t=progress;
    const lift=THREE.MathUtils.smoothstep(t,0,.43);
    const swing=THREE.MathUtils.smoothstep(t,.57,1);
    const release=THREE.MathUtils.smoothstep(atk.elapsed-atk.targeted!.cast.spec.windup,.07,.49);
    const length=Math.max(3.6,this.getRenderedWorldHeight()*1.02);
    const contact=Math.PI/2+Math.asin(THREE.MathUtils.clamp((club.position.y-.29)/length,0,.94));
    const angle=THREE.MathUtils.lerp(1.04-1.86*lift,contact,swing);
    club.rotation.set(THREE.MathUtils.lerp(angle,1.28,release),0,.18*(1-swing),'YXZ');
    if(spin){
      const sweep=THREE.MathUtils.smoothstep(t,.06,.36);
      const angle=1.04+.48*sweep+.24*Math.sin(t*Math.PI*2)-.38*THREE.MathUtils.smoothstep(t,.88,1);
      club.rotation.set(THREE.MathUtils.lerp(angle,1.28,release),(.97-.52*swing)*(1-release),0,'YXZ');
    }
    club.scale.setScalar(length/2.98);
    const action=atk.targeted!;
    if(t>=1 && !action.clubLanded){
      action.clubLanded=true;
      if(this.rig.root.visible && atk.elapsed-action.cast.spec.windup<.16){
        const tip=club.localToWorld(_tmpImpact.set(0,2.98,0));
        const center=_tmpSkyOrigin.set(action.cast.target.x,action.ground+.12,action.cast.target.z);
        this.vfx.spawnShockwave(tip,0xffcdfe,.2,3.5,.25);
        this.vfx.spawn3DLightningArcs(tip,this.vfx.reducedStrikeFx?2:5,0xcf77ff,1.15);
        this.vfx.spawnSimplexLightningBolt(tip,center,{
          colorHex:0xb540ff,coreHex:0xffede2,segments:14,displacement:.65,
          width:.27,duration:.26,branches:2,
        });
      }
    }
  }

  private emitStrikeEffects(atk: ActiveAttackData, aim: THREE.Vector3, apex: boolean, beat: number) {
    const hero = this.spec.id;
    const yaw = this.aimDirector ? this.castAimYaw : this.facingYaw;
    const height = this.getRenderedWorldHeight();
    const source = this.sampleStrikeSource(atk, yaw, height);
    const profile = this.getFormSyncProfile();
    const hue = strikeColor(hero, profile);
    const side = atk.strikeSide ?? 1;
    const power = atk.isUltimate ? 4 : atk.isSkill ? 3 : atk.hitstopKey === 'heavy' ? 2 : 1;
    const chain=atk.extendedComboId || (atk.comboMoveId && (this.comboChain.length>=2 || atk.comboMoveId.startsWith('combo_')) ? atk.comboMoveId : undefined);
    if (apex && atk.drawn) this.windupAttack = null;
    else if (apex) {
      if (!chain && !atk.mouseRoute && !atk.skillBeat && this.windupAttack === atk) {
        this.vfx.combos.trace(hero, this.windupSource, source, yaw, side, hue, power, profile);
      }
      this.windupAttack = null;
      if ((chain || atk.skillBeat) && !atk.mouseRoute) {
        const link=atk.skillBeat;
        const stage=link?.stage ?? THREE.MathUtils.clamp(this.comboChain.length,1,6);
        const reach=Math.min(this.position.distanceTo(aim),this.isMobaHero?mobaAttackReach(atk.range):atk.range);
        this.windupSource.set(this.position.x+Math.sin(yaw)*reach,this.position.y+Math.min(height*.52,2.2),
          this.position.z+Math.cos(yaw)*reach);
        this.vfx.combos.art.play(hero,this.formIndex,profile,{
          key:link?.key ?? chain!,left:stage,
          right:link?(link.taps||stage)+(link.direction==='S'?3:0):atk.groundSlam?5:atk.launchY>5?3:stage,
          family:link?.key==='E'?3:0,
        },stage,stage>=3 || !!atk.extendedComboId,source,this.windupSource,yaw,this.vfx.reducedStrikeFx);
      }
      this.vfx.spawnStrikeAccent(hero, profile, source, yaw, power, side, atk.mouseRoute);
      if (hero === 'loki_elbaf') {
        const options = { formIndex: this.formIndex, isHeavy: power > 1, isFinisher: atk.isUltimate || side === 0,
          scale: THREE.MathUtils.clamp(height/3.2, 1.25, 2.25), motionStyle: atk.motionStyle };
        if (this.formIndex <= 1) this.vfx.spawnLokiRagnirCleaveArc(source, yaw, side, options);
        else this.vfx.spawnNidhoggrClawRend(source, yaw, side, options);
      }
      if (profile.luffyFormMode === 'gear5') {
        this.vfx.spawnGear5ToonStarBurst(source, power > 1 ? 1.12 : .82);
      } else if (this.isPreTimeskipLuffy() && (this.isGear2Active() || this.isGear3Active())) {
        this.vfx.spawnSteamOrNikaClouds(source, this.isGear3Active() ? 4 : 3,
          this.isGear2Active() ? 0xffd6e0 : 0xffffff, 1.6);
      }
      // Keep the large, travelling skill effects separate from the contact burst.
      if (!chain && !atk.mouseRoute && !atk.skillBeat && (power > 1 || this.comboChain.length >= 3)) {
        const tier = atk.isUltimate ? 4 : atk.isSkill ? ((atk.skillSpec?.rageCost ?? 0) >= 200 ? 3 : 2) : 1;
        this.vfx.spawnHeroSignatureSkillVFX(hero, this.formIndex, this.subMode, source, aim, yaw, tier, side);
      }
    }
    if (beat >= 0 && atk.mouseRoute) {
      const forward = (aim.x - this.position.x)*Math.sin(yaw) + (aim.z - this.position.z)*Math.cos(yaw);
      const reach = atk.mousePreviewReach ?? THREE.MathUtils.clamp(forward, 1.6,
        this.isMobaHero ? mobaAttackReach(atk.range) : atk.range);
      this.vfx.combos.beat(hero, this.position, yaw, this.getFormAccentHex(), atk.mouseRoute, beat,
        beat === (atk.totalHits ?? 1)-1, reach, THREE.MathUtils.clamp(height*.52,1.6,3.6), profile, source,this.formIndex);
    }
  }

  private animatePose(dt: number, elapsed: number): void {
    const r = this.rig;
    const k = 1 - Math.exp(-16 * dt);
    const camTurn = Math.sin(this.facingYaw) >= 0 ? -1 : 1;
    const isShowcase = Math.abs(Math.cos(this.facingYaw)) > 0.65;

    let torsoRotX = 0;
    let torsoRotY = 0;
    let bodyRotX = 0;
    let bodyRotY = 0;
    let bodyRotZ = 0;
    let bodyPosY = 0;
    let headRotX = 0;
    let headRotY = 0;
    let lShX = 0;
    let rShX = 0;
    let lShZ = -0.22;
    let rShZ = 0.22;
    let lElbX = -0.35;
    let rElbX = -0.35;
    let lElbZ = 0;
    let rElbZ = 0;
    let lHipX = 0;
    let rHipX = 0;
    let lShinX = 0;
    let rShinX = 0;

    if (this.state === 'ko') {
      bodyRotX = -Math.PI * 0.48;
      lShZ = -1.1;
      rShZ = 1.1;
      lElbX = -0.2;
      rElbX = -0.2;
    } else if (this.state === 'hitstun' || this.state === 'launched' || this.state === 'knockdown') {
      const snap=this.stunReactionTimer>0?Math.sin((.52-this.stunReactionTimer)*34)*Math.min(1,this.stunReactionTimer*5):0;
      const side=this.stunReactionSide;
      const recovery=1-THREE.MathUtils.smoothstep(this.stunReactionTimer,.08,.46);
      torsoRotX = (this.state==='knockdown'?-.72:-.45)-.16*recovery;
      torsoRotY = side*(.18*recovery+snap*.12);
      bodyRotZ = side*(.18*recovery+snap*.08);
      headRotX = -.25-.16*recovery;
      lShX = -.8-.34*recovery-snap*.18;
      rShX = -.8-.34*recovery+snap*.18;
      lShZ = -.7-side*.22*recovery;
      rShZ = .7+side*.22*recovery;
      lElbX = -.65-.3*recovery;
      rElbX = -.65-.3*recovery;
      lHipX = -.2*recovery;
      rHipX = -.16*recovery;
      lShinX = .18*recovery;
      rShinX = .12*recovery;
    } else if(this.gesture>0){
      // One hand up, fingers crooked.
      const weight=Math.sin(Math.PI*(1-this.gesture/.42));
      torsoRotX=.12*weight;
      torsoRotY=.34*weight;
      rShX=-2.1*weight;
      rShZ=.3*weight;
      rElbX=-.7*weight;
      lShX=.4*weight;
      lHipX=-.3*weight;
      rHipX=.2*weight;
    } else if (this.state === 'guard' || this.state === 'perfect_guard' || (!this.activeAttack && this.stepStatus?.g)) {
      torsoRotX = 0.22;
      lShX = -1.15;
      rShX = -1.15;
      lShZ = 0.42;
      rShZ = -0.42;
      lElbX = -1.35;
      rElbX = -1.35;
    } else if (this.state === 'transform') {
      torsoRotX = -0.24;
      headRotX = -0.22;
      lShX = -0.45;
      rShX = -0.45;
      lShZ = -1.25;
      rShZ = 1.25;
      lElbX = -0.85;
      rElbX = -0.85;
    } else if (this.state === 'dash') {
      torsoRotX = 0.56;
      headRotX = -0.32;
      lShX = 0.85;
      rShX = 0.85;
      lElbX = -0.55;
      rElbX = -0.55;
      lHipX = -0.42;
      rHipX = 0.45;
    } else if (
      this.state === 'attack' ||
      this.state === 'skill' ||
      this.state === 'ultimate'
    ) {
      const atk = this.activeAttack;
      const dur = Math.max(0.05, (atk?.startupSec ?? 0.15) + (atk?.activeSec ?? 0.25));
      const p = atk?.mouseRoute || (atk?.targeted && !atk.isGatlingStorm) ? this.computePhaseLockedAttackProgress(atk) : atk ? Math.min(1, atk.elapsed / dur) : 0.5;
      const inStartup = atk?.targeted && !atk.isGatlingStorm ? p<.26 : atk?.mouseRoute ? p<.28 : Boolean(atk && atk.elapsed < atk.startupSec);
      const swing = Math.sin(p * Math.PI);
      const style = atk?.motionStyle ?? 'standard';
      const isBoundmanPose =
        this.isLuffyFighter() && this.isGear4Active() && this.subMode === 'boundman';

      if(this.spec.id==='kaido' && atk?.targeted?.cast.spec.motion==='flight'){
        const windup=atk.targeted.cast.spec.windup;
        const lift=THREE.MathUtils.smoothstep(atk.elapsed/windup,0,.44);
        const smash=THREE.MathUtils.smoothstep(atk.elapsed/windup,.60,.96);
        const hold=1-THREE.MathUtils.smoothstep(atk.elapsed-windup,.09,.48);
        torsoRotX=(-.42*lift+.99*smash)*hold;
        torsoRotY=(-.38*lift+.63*smash)*hold;
        headRotX=-torsoRotX*.54;
        rShX=(-1.24-1.68*lift+1.77*smash)*hold;
        lShX=rShX+.22;
        rShZ=.25-.58*smash;
        lShZ=-.26+.63*smash;
        rElbX=lElbX=(-.76+.63*smash)*hold;
        rHipX=-.87*hold;
        lHipX=.35-.8*smash;
        rShinX=.82*hold;
        lShinX=.53*smash*hold;
      }else if (style === 'gatling_storm' || style === 'storm_spiral') {
        // Wide rooted horse-stance while firing rapid alternating Left/Right Gatling Storm (or Boundman Kong Organ)!
        const pump = Math.sin(elapsed * (isBoundmanPose ? 44 : 54));
        torsoRotX = style === 'storm_spiral' ? -0.18 : isBoundmanPose ? 0.24 : 0.32;
        torsoRotY = pump * (isBoundmanPose ? 0.26 : 0.34);
        if (style === 'storm_spiral' && !isBoundmanPose) {
          bodyRotY = p * Math.PI * 4;
        }
        lHipX = -0.38;
        rHipX = 0.38;
        lShinX = 0.44;
        rShinX = 0.44;
        lShX = (style === 'storm_spiral' && !isBoundmanPose ? -1.85 : -1.32) + pump * 0.78;
        rShX = (style === 'storm_spiral' && !isBoundmanPose ? -1.85 : -1.32) - pump * 0.78;
        if (isBoundmanPose) {
          lShZ = -0.78;
          rShZ = 0.78;
        }
        lElbX = -0.22 - Math.max(0, pump) * 0.35;
        rElbX = -0.22 - Math.max(0, -pump) * 0.35;
      } else if (style === 'thumb_blow_giant' || style === 'thumb_blow_corkscrew') {
        if (inStartup) {
          // Canonical Hone Fusen: Luffy bites his right thumb & puffs chest up with pressurized air!
          torsoRotX = -0.26;
          headRotX = 0.14;
          rShX = -1.68;
          rShZ = -0.48;
          rElbX = -2.12;
          lShX = -0.35;
          lShZ = -0.75;
          lElbX = -0.9;
          lHipX = -0.25;
          rHipX = 0.25;
        } else {
          // Massive forward body-throw driving the 5.9x–7.8x Colossal Haki Fist!
          torsoRotX = 0.52 * swing;
          torsoRotY = style === 'thumb_blow_corkscrew' ? p * Math.PI * 2 : 0.68 * swing;
          rShX = -1.72;
          rElbX = -0.08;
          lShX = 0.75;
          lElbX = -0.95;
          lHipX = -0.55;
          rHipX = 0.45;
        }
      } else if (style === 'giant_leg_axe') {
        if (inStartup && this.isLuffyFighter() && this.isGear3Active()) {
          // Thumb-blow into leg before kicking 9.8m sky-high!
          torsoRotX = -0.32;
          rShX = -1.62;
          rShZ = -0.45;
          rElbX = -2.05;
          rHipX = -2.35;
        } else {
          const slamT = atk
            ? THREE.MathUtils.clamp((atk.elapsed - atk.startupSec) / Math.max(0.08, atk.activeSec), 0, 1)
            : 0.5;
          // Kick straight up (-2.75 rad) then cleave vertically down (+0.25 rad)!
          rHipX = slamT < 0.35 ? -2.75 : THREE.MathUtils.lerp(-2.75, 0.2, (slamT - 0.35) / 0.65);
          torsoRotX = slamT < 0.35 ? -0.42 : 0.48;
          lShZ = -0.85;
          rShZ = 0.85;
        }
      } else if (style === 'twin_bazooka') {
        if (inStartup) {
          if (isBoundmanPose) {
            // Boundman Leo Bazooka spring compression: shoulders brace wide & cock back!
            torsoRotX = -0.26;
            bodyPosY = -0.1;
            lShX = -0.52;
            rShX = -0.52;
            lShZ = -0.68;
            rShZ = 0.68;
            lElbX = -1.68;
            rElbX = -1.68;
          } else {
            // Stretch both arms far behind back!
            torsoRotX = 0.38;
            lShX = 1.25;
            rShX = 1.25;
            lElbX = -0.2;
            rElbX = -0.2;
          }
        } else {
          // Snap both palms forward simultaneously!
          torsoRotX = isBoundmanPose ? 0.52 : 0.48;
          bodyPosY = isBoundmanPose ? 0.12 : 0;
          lShX = isBoundmanPose ? -1.68 : -1.58;
          rShX = isBoundmanPose ? -1.68 : -1.58;
          lShZ = isBoundmanPose ? -0.24 : 0.16;
          rShZ = isBoundmanPose ? 0.24 : -0.16;
          lElbX = -0.06;
          rElbX = -0.06;
        }
      } else if (style === 'rocket_slingshot') {
        // Horizontal flying torpedo / Rhino Schneider twin-foot dropkick!
        const isDropkick = Boolean(atk?.skillSpec?.type.includes('dropkick'));
        bodyRotX = isDropkick ? -0.85 : 0.92;
        lShX = isDropkick ? 0.6 : -1.55;
        rShX = isDropkick ? 0.6 : -1.55;
        lHipX = isDropkick ? -1.45 : 0.35;
        rHipX = isDropkick ? -1.45 : 0.35;
      } else if (style === 'corkscrew_rifle') {
        if (isBoundmanPose) {
          // Kong Gun / Over Kong Gun: deep spring-compression shoulder recoil -> straight cannon thrust!
          if (inStartup) {
            torsoRotX = -0.24;
            torsoRotY = -0.45;
            bodyPosY = -0.1;
            rShX = 0.24;
            rShZ = 0.58;
            rElbX = -1.75;
            lShX = -0.42;
            lShZ = -0.55;
            lElbX = -1.25;
          } else {
            torsoRotX = 0.48;
            torsoRotY = 0.55;
            bodyPosY = 0.14;
            rShX = -1.78;
            rShZ = 0.22;
            rElbX = -0.04;
            lShX = 0.74;
            lElbX = -0.95;
          }
        } else {
          // Full 360° coiled torso twist + piercing Haki punch!
          bodyRotY = p * Math.PI * 2;
          torsoRotX = 0.36;
          rShX = -1.65;
          rElbX = -0.08;
          lShX = 0.72;
        }
      } else if (this.activeAttack?.targeted?.cast.spec.travel==='spin') {
        // The root supplies the turns. Brace the free arm and extend the club arm.
        const turn=THREE.MathUtils.smoothstep(this.activeAttack.elapsed,0,.34);
        torsoRotX=.16*turn;
        torsoRotY=-.42*turn+.7*THREE.MathUtils.smoothstep(this.activeAttack.elapsed,.68,.94);
        rShZ=1.2*turn;
        rShX=-.68*turn;
        rElbX=-.23;
        lShZ=-.91*turn;
        lElbX=-1.05;
        lHipX=-.52*turn;
        rHipX=.33*turn;
      } else if (style === 'handstand_spin') {
        // Sanji Party Table Kick Course: upside-down handstand on floor + 720° split-leg wheel!
        bodyRotZ = Math.PI;
        bodyPosY = 2.42;
        bodyRotY = p * Math.PI * 4;
        lShX = -3.05;
        rShX = -3.05;
        lElbX = -0.05;
        rElbX = -0.05;
        lHipX = -1.42;
        rHipX = 1.42;
      } else if (style === 'vertical_split_kick') {
        // Sanji Anti-Manner / Grill Shot: 180° vertical overhead blazing leg split!
        torsoRotX = -0.38 * swing;
        torsoRotY = 0.45 * swing;
        rHipX = -2.82 * swing;
        rShinX = 0.06;
        lHipX = 0.22;
        lShZ = -0.55;
        rShZ = 0.55;
      } else if (style === 'spin_tornado') {
        // 1080° Tatsumaki / Whip / Dragon Twister whirlwind!
        bodyRotY = p * Math.PI * 6;
        torsoRotX = 0.18;
        lShZ = -1.45;
        rShZ = 1.45;
        lElbX = -0.18;
        rElbX = -0.18;
        if (this.isLuffyFighter()) {
          rHipX = -1.48;
        }
      } else if (style === 'sky_meteor_drop') {
        // High-altitude leap -> meteor crash pose!
        const diving = Boolean(atk?.diveExecuted);
        if (this.isSanjiFighter()) {
          bodyRotX = diving ? 0.55 : -0.35;
          rHipX = diving ? -1.95 : -0.9;
          lHipX = 0.45;
        } else if ((this.spec.id as string) === 'kaido' || (this.spec.id as string) === 'loki_elbaf') {
          torsoRotX = diving ? 0.62 : -0.48;
          rShX = diving ? -0.45 : -2.75;
          lShX = diving ? -0.45 : -2.45;
        } else {
          torsoRotX = diving ? 0.48 : -0.3;
          rShX = diving ? -1.55 : -2.65;
          lShZ = -0.8;
        }
      } else if (style === 'thunder_bagua_blitz' || style === 'soru_blink') {
        if (inStartup) {
          // Low coiled Iaijutsu / Thunder Bagua crouch!
          torsoRotX = 0.55;
          torsoRotY = -0.95;
          lHipX = -0.65;
          rHipX = 0.55;
          lShinX = 0.75;
          rShinX = 0.65;
          rShX = 0.65;
          lShX = -0.85;
        } else {
          // Explosive follow-through slash / blitz!
          torsoRotX = 0.42;
          torsoRotY = 1.15;
          rShX = -1.45;
          rShZ = -0.85;
          lShX = -1.25;
          lShZ = 0.85;
          lHipX = -0.48;
          rHipX = 0.52;
        }
      } else if (style === 'roar_mouth_beam') {
        if (this.spec.id === 'kaido' || (this.spec.id as string) === 'loki_elbaf') {
          // Kaido Bolo Breath / Níðhöggr Abyssal Sky Breath: chest & head rear back, then snap forward roaring!
          torsoRotX = inStartup ? -0.42 : 0.36;
          headRotX = inStartup ? -0.45 : 0.18;
          lShZ = -1.05;
          rShZ = 1.05;
        } else {
          // Zoro Phoenix / Snakeman Python wave launch!
          torsoRotY = -0.85 + swing * 2.15;
          torsoRotX = 0.28;
          rShX = -1.55 * swing;
          lShX = -1.35 * swing;
        }
      } else if (style === 'overhead_cleave' || style === 'combo_apex_smash') {
        torsoRotX = -0.52 + swing * 1.24;
        rShX = -2.75 + swing * 2.45;
        lShX = -2.45 + swing * 2.18;
        rElbX = -0.3;
        lElbX = -0.3;
      } else if (style === 'combo_flurry_barrage') {
        const pump = Math.sin(elapsed * 52);
        torsoRotX = 0.28;
        torsoRotY = pump * 0.56;
        lShX = -1.45 + pump * 0.85;
        rShX = -1.45 - pump * 0.85;
        lElbX = -0.25 - Math.max(0, pump) * 0.35;
        rElbX = -0.25 - Math.max(0, -pump) * 0.35;
        lHipX = -0.35;
        rHipX = 0.35;
      } else if (style === 'combo_uppercut') {
        torsoRotX = 0.25 - swing * 0.65;
        torsoRotY = -0.5 + swing * 1.25;
        rShX = 0.45 - swing * 2.95;
        rElbX = -0.65 * (1 - swing * 0.5);
        lShX = 0.45;
        lElbX = -0.9;
      } else if (style === 'combo_spin_backfist') {
        bodyRotY = p * Math.PI * 2;
        torsoRotX = 0.22;
        rShX = -1.35;
        rShZ = 1.25;
        lShZ = -0.85;
      } else if (style === 'combo_sweep_low') {
        bodyRotY = -p * Math.PI * 2;
        torsoRotX = 0.52;
        lHipX = -1.25;
        rHipX = 0.65;
        lShZ = -1.1;
        rShZ = 1.1;
      } else if (style === 'combo_lunge_pierce') {
        torsoRotX = 0.48 * swing;
        torsoRotY = -0.75 + swing * 1.35;
        rShX = -1.72 * swing;
        rElbX = -0.06;
        lShX = 0.85 * swing;
        lHipX = -0.52 * swing;
        rHipX = 0.48 * swing;
      } else if (style === 'flurry_kick') {
        const kickWave = Math.sin(elapsed * 46);
        torsoRotX = -0.28;
        torsoRotY = kickWave * 0.85;
        rHipX = kickWave > 0 ? -1.95 * kickWave : 0.2;
        lHipX = kickWave < 0 ? 1.95 * kickWave : 0.2;
        lShZ = -0.55;
        rShZ = 0.55;
      } else if (HERO_STROKES[this.spec.id][0] === 'kick') {
        const side = atk?.strikeSide ?? 1;
        torsoRotX = -0.38 * swing;
        if (side < 0) {
          torsoRotY = -swing * 1.45;
          lHipX = -1.92 * swing;
          lShinX = 0.22;
          rHipX = 0.24 * swing;
        } else {
          torsoRotY = swing * 1.45;
          rHipX = -1.92 * swing;
          rShinX = 0.22;
          lHipX = 0.24 * swing;
        }
        lShZ = -0.65;
        rShZ = 0.65;
        lElbX = -0.8;
        rElbX = -0.8;
      } else if (this.isSwordFighter() || (this.spec.id as string) === 'katakuri_mochi') {
        const side = atk?.strikeSide ?? 1;
        const dir = side < 0 ? -1 : 1;
        torsoRotY = (-0.82 + swing * 2.15) * dir;
        torsoRotX = 0.28;
        rShX = -1.58 * swing;
        lShX = -1.38 * swing;
        rShZ = (0.68 - swing * 1.35) * dir;
        lShZ = (-0.68 + swing * 1.35) * dir;
        lElbX = -0.42;
        rElbX = -0.42;
      } else if (
        (this.spec.id as string) === 'kaido' ||
        (this.spec.id as string) === 'bigmom_soul' ||
        (this.spec.id as string) === 'loki_elbaf' ||
        (this.spec.id as string) === 'sengoku_buddha' ||
        (this.spec.id as string) === 'blackbeard_dark' ||
        (this.spec.id as string) === 'magellan_venom'
      ) {
        const side = atk?.strikeSide ?? 1;
        torsoRotX = -0.45 + swing * 1.1;
        if (side < 0) {
          torsoRotY = 0.65 - swing * 1.45;
          lShX = -2.35 + swing * 2.2;
          lElbX = -0.55 + swing * 0.35;
          rShX = -0.75;
          rElbX = -0.7;
        } else {
          torsoRotY = -0.65 + swing * 1.45;
          rShX = -2.35 + swing * 2.2;
          rElbX = -0.55 + swing * 0.35;
          lShX = -0.75;
          lElbX = -0.7;
        }
      } else {
        // Brawlers & Luffy: Crisp alternating Left Punch <-> Right Punch <-> Twin-Arm Finisher!
        // Boundman synchronizes spring-compression shoulder recoil on startup -> forward cannon thrust in lockstep with the Haki fist!
        const side = atk?.strikeSide ?? 1;
        if (isBoundmanPose && atk) {
          const compU = inStartup
            ? THREE.MathUtils.clamp(atk.elapsed / Math.max(0.03, atk.startupSec), 0, 1)
            : 0;
          const actU = !inStartup
            ? THREE.MathUtils.clamp(
                (atk.elapsed - atk.startupSec) / Math.max(0.04, atk.activeSec),
                0,
                1
              )
            : 0;
          const thrust = !inStartup
            ? 1 - Math.pow(1 - Math.min(1, actU * 2.2), 4)
            : 0;

          if (side === 0 || atk.limbStretch === 'bothArms') {
            torsoRotX = inStartup ? -0.22 * compU : 0.46 * thrust;
            torsoRotY = 0;
            bodyPosY = inStartup ? -0.1 * compU : 0.12 * Math.sin(actU * Math.PI);
            lShX = inStartup ? -0.55 + 0.45 * compU : -1.72 * thrust;
            rShX = inStartup ? -0.55 + 0.45 * compU : -1.72 * thrust;
            lShZ = inStartup ? -0.62 : -0.22;
            rShZ = inStartup ? 0.62 : 0.22;
            lElbX = inStartup ? -1.62 : -0.06;
            rElbX = inStartup ? -1.62 : -0.06;
            lHipX = -0.35 * (inStartup ? compU : thrust);
            rHipX = 0.35 * (inStartup ? compU : thrust);
          } else if (side < 0 || atk.limbStretch === 'leftArm') {
            torsoRotY = inStartup ? 0.48 * compU : -0.68 * thrust;
            torsoRotX = inStartup ? -0.2 * compU : 0.38 * thrust;
            bodyPosY = inStartup ? -0.08 * compU : 0.12 * Math.sin(actU * Math.PI);
            lShX = inStartup ? 0.2 * compU - 0.3 : -1.78 * thrust;
            lShZ = inStartup ? -0.56 : -0.24;
            lElbX = inStartup ? -1.68 : -0.06;
            rShX = inStartup ? -0.45 : 0.68 * thrust;
            rShZ = 0.48;
            rElbX = -1.15;
            lHipX = 0.32 * thrust;
            rHipX = -0.28 * thrust;
          } else {
            torsoRotY = inStartup ? -0.48 * compU : 0.68 * thrust;
            torsoRotX = inStartup ? -0.2 * compU : 0.38 * thrust;
            bodyPosY = inStartup ? -0.08 * compU : 0.12 * Math.sin(actU * Math.PI);
            rShX = inStartup ? 0.2 * compU - 0.3 : -1.78 * thrust;
            rShZ = inStartup ? 0.56 : 0.24;
            rElbX = inStartup ? -1.68 : -0.06;
            lShX = inStartup ? -0.45 : 0.68 * thrust;
            lShZ = -0.48;
            lElbX = -1.15;
            lHipX = -0.32 * thrust;
            rHipX = 0.28 * thrust;
          }
        } else if (side === 0 || atk?.limbStretch === 'bothArms') {
          torsoRotX = 0.42 * swing;
          torsoRotY = 0;
          lShX = -1.64 * swing;
          rShX = -1.64 * swing;
          lShZ = 0.16;
          rShZ = -0.16;
          lElbX = -0.1 * (1 - swing);
          rElbX = -0.1 * (1 - swing);
          lHipX = -0.35 * swing;
          rHipX = 0.35 * swing;
        } else if (side < 0 || atk?.limbStretch === 'leftArm') {
          // Left Hook / Left Gomu Gomu Pistol!
          torsoRotY = 0.58 - swing * 1.32;
          torsoRotX = 0.26 * swing;
          lShX = -1.68 * swing;
          lElbX = -0.12 * (1 - swing);
          rShX = 0.58 * swing;
          rElbX = -0.95;
          lHipX = 0.32 * swing;
          rHipX = -0.28 * swing;
        } else {
          // Right Straight / Right Gomu Gomu Pistol!
          torsoRotY = -0.58 + swing * 1.32;
          torsoRotX = 0.26 * swing;
          rShX = -1.68 * swing;
          rElbX = -0.12 * (1 - swing);
          lShX = 0.58 * swing;
          lElbX = -0.95;
          lHipX = -0.32 * swing;
          rHipX = 0.28 * swing;
        }

        if (atk?.limbStretch === 'rightLeg') {
          rHipX = -1.68 * swing;
          torsoRotX = -0.28;
        } else if (atk?.limbStretch === 'leftLeg') {
          lHipX = -1.68 * swing;
          torsoRotX = -0.28;
        }
      }
    } else if (this.state === 'move') {
      const s = Math.sin(this.walkCycle);
      torsoRotX = 0.3;
      headRotX = -0.22;
      torsoRotY = s * 0.16;
      lHipX = s * 0.85;
      rHipX = -s * 0.85;
      lShinX = Math.max(0, -s * 0.78);
      rShinX = Math.max(0, s * 0.78);
      lShX = -s * 0.72 + 0.22;
      rShX = s * 0.72 + 0.22;
      lElbX = -0.85;
      rElbX = -0.85;
    } else if (this.state === 'jump') {
      torsoRotX = 0.16;
      lHipX = -0.55;
      rHipX = -0.25;
      lShinX = 0.85;
      rShinX = 0.45;
      lShZ = -0.65;
      rShZ = 0.65;
      lElbX = -0.75;
      rElbX = -0.75;
    } else {
      const breath = Math.sin(elapsed * 3.1 + this.slot * 1.3);
      const turnAmt = isShowcase ? 0.08 : 0.42;

      if (this.isLuffyFighter()) {
        if (this.isGear4Active() && this.subMode === 'boundman') {
          // Boundman: Heavy pneumatic gorilla-muscle bounce & wide Haki cannon guard!
          const pneu = Math.abs(Math.sin(elapsed * 6.8));
          bodyPosY = pneu * 0.14;
          torsoRotX = 0.12 - pneu * 0.06;
          torsoRotY = camTurn * (turnAmt * 0.72);
          headRotY = camTurn * (isShowcase ? -0.08 : 0.16);
          lShX = -0.38 - pneu * 0.08;
          rShX = -0.46 + pneu * 0.08;
          lShZ = -0.48;
          rShZ = 0.48;
          lElbX = -1.18;
          rElbX = -1.24;
          lHipX = -0.34 - pneu * 0.12;
          rHipX = 0.28 + pneu * 0.12;
          lShinX = 0.48 + pneu * 0.16;
          rShinX = 0.42 + pneu * 0.16;
        } else if (this.isGear4Active() && this.subMode === 'snakeman') {
          // Snakeman: Coiled Python Kung-Fu viper stance (lead cobra hand high, weaving torso)!
          const weave = Math.sin(elapsed * 4.8);
          torsoRotX = 0.16;
          torsoRotY = camTurn * (turnAmt + 0.18) + weave * 0.12;
          headRotY = -weave * 0.08 + camTurn * (isShowcase ? -0.08 : 0.2);
          headRotX = -0.08;
          rShX = -0.92 + weave * 0.08;
          rShZ = 0.22;
          rElbX = -0.68;
          lShX = -0.48 - weave * 0.08;
          lShZ = -0.38;
          lElbX = -1.42;
          lHipX = -0.28;
          rHipX = 0.32;
          lShinX = 0.36;
          rShinX = 0.32;
        } else {
          const isG5 = this.isGear5Active();
          const g5Bounce = isG5 ? Math.sin(elapsed * 6.4) * 0.09 : 0;
          if (isG5) {
            bodyPosY = Math.abs(Math.sin(elapsed * 5.6)) * 0.12;
          }
          torsoRotX = 0.04 + breath * 0.025 + g5Bounce;
          torsoRotY = camTurn * turnAmt;
          headRotY = camTurn * (isShowcase ? -0.1 : 0.18);
          headRotX = -0.03 + breath * 0.02;
          lShX = 0.14 - breath * 0.04;
          rShX = -0.26 + breath * 0.04;
          lShZ = -0.22;
          rShZ = 0.24;
          lElbX = -0.95;
          rElbX = -1.12;
          lElbZ = 0.24;
          rElbZ = -0.24;
          lHipX = -0.14;
          rHipX = 0.14;
          lShinX = 0.2;
          rShinX = 0.16;
        }
      } else if ((this.spec.id as string) === 'jinbe_tide') {
        // Jinbe: Authentic wide Fish-Man Karate (`Gyojin Karate`) deep horse-stance (`Kiba-Dachi`)!
        bodyPosY = -0.14 + breath * 0.02;
        torsoRotX = 0.06 + breath * 0.02;
        torsoRotY = camTurn * (turnAmt * 0.78);
        headRotY = camTurn * (isShowcase ? -0.06 : 0.18);
        headRotX = -0.02;
        rShX = -0.78 + breath * 0.04;
        rShZ = 0.38;
        rElbX = -0.58;
        lShX = 0.18 - breath * 0.03;
        lShZ = -0.44;
        lElbX = -1.32;
        lHipX = -0.38;
        rHipX = 0.38;
        lShinX = 0.52;
        rShinX = 0.52;
      } else if ((this.spec.id as string) === 'zoro' || (this.spec.id as string) === 'zoro_pre_ts') {
        torsoRotX = 0.08 + breath * 0.02;
        torsoRotY = camTurn * (turnAmt + 0.06);
        headRotY = camTurn * (isShowcase ? -0.08 : 0.22);
        headRotX = 0.03;
        lShX = -0.4 - breath * 0.03;
        rShX = -0.5 + breath * 0.03;
        lShZ = -0.28;
        rShZ = 0.3;
        lElbX = -0.72;
        rElbX = -0.78;
        lHipX = -0.22;
        rHipX = 0.2;
        lShinX = 0.28;
        rShinX = 0.22;
      } else if (this.isSanjiFighter()) {
        torsoRotX = -0.03 + breath * 0.02;
        torsoRotY = camTurn * turnAmt;
        headRotY = camTurn * (isShowcase ? -0.08 : 0.18);
        headRotX = 0.02;
        lShX = 0.14;
        rShX = 0.12;
        lShZ = -0.14;
        rShZ = 0.14;
        lElbX = -0.55;
        rElbX = -0.52;
        lElbZ = 0.22;
        rElbZ = -0.22;
        lHipX = -0.1;
        rHipX = 0.14;
        lShinX = 0.14;
        rShinX = 0.16;
      } else {
        torsoRotX = 0.05 + breath * 0.03;
        torsoRotY = camTurn * (turnAmt * 0.85);
        headRotY = camTurn * (isShowcase ? -0.08 : 0.16);
        headRotX = 0.04;
        lShX = -0.18 - breath * 0.04;
        lShZ = -0.26;
        lElbX = -0.78;
        rShX = -0.48 + breath * 0.04;
        rShZ = 0.32;
        rElbX = -0.85;
        lHipX = -0.14;
        rHipX = 0.14;
        lShinX = 0.18;
        rShinX = 0.16;
      }
    }

    const isSpinningBody = bodyRotY !== 0 || bodyRotZ !== 0;
    const procLeanPitch = this.state === 'ko' || isSpinningBody ? 0 : this.motionLean.pitch;
    const procLeanRoll = this.state === 'ko' || isSpinningBody ? 0 : this.motionLean.roll;
    r.bodyPivot.rotation.x = THREE.MathUtils.lerp(r.bodyPivot.rotation.x, bodyRotX + procLeanPitch, k);
    r.bodyPivot.rotation.y = isSpinningBody
      ? bodyRotY
      : THREE.MathUtils.lerp(r.bodyPivot.rotation.y, 0, k);
    r.bodyPivot.rotation.z = isSpinningBody
      ? bodyRotZ
      : THREE.MathUtils.lerp(r.bodyPivot.rotation.z, procLeanRoll, k);
    r.bodyPivot.position.y = THREE.MathUtils.lerp(r.bodyPivot.position.y, bodyPosY, k);
    // Expressive Anime Head/Face Micro-Motion (eliminates stiff "plastic doll" stare!)
    const expressiveRoll =
      this.state === 'hitstun' || this.state === 'launched' || this.state === 'knockdown'
        ? Math.sin(elapsed * 26) * 0.12 * (this.stunReactionTimer>0?Math.min(1,this.stunReactionTimer*4):1)
        : this.state === 'attack' || this.state === 'skill' || this.state === 'ultimate'
          ? -torsoRotY * 0.22
          : Math.sin(elapsed * 2.1 + this.slot) * 0.032;
    const expressivePitchBoost =
      this.isAwakened && this.state === 'idle' ? -0.05 + Math.sin(elapsed * 4.2) * 0.025 : 0;

    // Fallback rig uses the same contact phase as the skinned hammer.
    if (this.spec.id==='loki_elbaf' && this.formIndex<2 && this.activeAttack) {
      const a=this.activeAttack, p=this.computePhaseLockedAttackProgress(a);
      const coil=Math.sin(Math.PI*Math.min(1,p/.28));
      const hit=Math.sin(Math.PI*THREE.MathUtils.smoothstep(p,.12,.9));
      const heavy=a.groundSlam || a.isUltimate || a.motionStyle==='combo_apex_smash';
      const side=a.motionStyle==='gatling_storm'?Math.cos(8*Math.PI*p):a.strikeSide||1;
      torsoRotY=side*(.64*coil-.8*hit);
      torsoRotX=-.16*coil+(heavy?.52:.26)*hit;
      rShX=-.42-(heavy?2.14:.85)*coil-.92*hit;
      rShZ=.22+side*(.7*coil-.56*hit);
      rElbX=-.58-.75*coil+.42*hit;
      lShX=-.63-.72*coil+.58*hit;
      lHipX-=.32*hit;
      rHipX+=.27*hit;
    }
    r.torso.rotation.x = THREE.MathUtils.lerp(r.torso.rotation.x, torsoRotX, k);
    r.torso.rotation.y = THREE.MathUtils.lerp(r.torso.rotation.y, torsoRotY, k);
    r.head.rotation.x = THREE.MathUtils.lerp(
      r.head.rotation.x,
      headRotX + expressivePitchBoost,
      k
    );
    r.head.rotation.y = THREE.MathUtils.lerp(r.head.rotation.y, headRotY, k);
    r.head.rotation.z = THREE.MathUtils.lerp(r.head.rotation.z, expressiveRoll, k);
    r.leftShoulder.rotation.x = THREE.MathUtils.lerp(r.leftShoulder.rotation.x, lShX, k);
    r.rightShoulder.rotation.x = THREE.MathUtils.lerp(r.rightShoulder.rotation.x, rShX, k);
    r.leftShoulder.rotation.z = THREE.MathUtils.lerp(r.leftShoulder.rotation.z, lShZ, k);
    r.rightShoulder.rotation.z = THREE.MathUtils.lerp(r.rightShoulder.rotation.z, rShZ, k);
    r.leftForearm.rotation.x = THREE.MathUtils.lerp(r.leftForearm.rotation.x, lElbX, k);
    r.rightForearm.rotation.x = THREE.MathUtils.lerp(r.rightForearm.rotation.x, rElbX, k);
    r.leftForearm.rotation.z = THREE.MathUtils.lerp(r.leftForearm.rotation.z, lElbZ, k);
    r.rightForearm.rotation.z = THREE.MathUtils.lerp(r.rightForearm.rotation.z, rElbZ, k);
    r.leftHip.rotation.x = THREE.MathUtils.lerp(r.leftHip.rotation.x, lHipX, k);
    r.rightHip.rotation.x = THREE.MathUtils.lerp(r.rightHip.rotation.x, rHipX, k);
    r.leftShin.rotation.x = THREE.MathUtils.lerp(r.leftShin.rotation.x, lShinX, k);
    r.rightShin.rotation.x = THREE.MathUtils.lerp(r.rightShin.rotation.x, rShinX, k);
  }

  public getShipStatusPills(): ShipCombatStatusPill[] {
    const pills: ShipCombatStatusPill[] = [];
    if (this.shipPoisonTimer > 0.05) {
      pills.push({
        id: 'poison',
        labelVi: 'ĐỘC PHÁO HẠM',
        valueLabel: `-${Math.max(2, Math.round(this.shipPoisonDps))}/s`,
        remainingSec: Number(this.shipPoisonTimer.toFixed(1)),
        colorHex: this.shipPoisonDualBurn ? '#ec4899' : '#34d399',
        isDebuff: true,
      });
    }
    if (this.shipDefShredTimer > 0.05 && this.shipDefShredPct > 0) {
      pills.push({
        id: 'shred',
        labelVi: 'PHÁ GIÁP',
        valueLabel: `-${Math.round(this.shipDefShredPct)}%`,
        remainingSec: Number(this.shipDefShredTimer.toFixed(1)),
        colorHex: '#fbbf24',
        isDebuff: true,
      });
    }
    if (this.shipArmorBuffTimer > 0.05 && this.shipArmorBuffPct > 0) {
      pills.push({
        id: 'armor',
        labelVi: 'GIÁP CHIẾN HẠM',
        valueLabel: `+${Math.round(this.shipArmorBuffPct)}%`,
        remainingSec: Number(this.shipArmorBuffTimer.toFixed(1)),
        colorHex: '#60a5fa',
      });
    }
    if (this.shipAtkBuffTimer > 0.05 && this.shipAtkBuffPct > 0) {
      pills.push({
        id: 'atk',
        labelVi: 'CÔNG KÍCH HẠM',
        valueLabel: `+${Math.round(this.shipAtkBuffPct)}%`,
        remainingSec: Number(this.shipAtkBuffTimer.toFixed(1)),
        colorHex: '#f87171',
      });
    }
    if (this.shipSpeedBuffTimer > 0.05 && this.shipSpeedBuffPct > 0) {
      pills.push({
        id: 'speed',
        labelVi: 'TỐC ĐỘ HẠM',
        valueLabel: `+${Math.round(this.shipSpeedBuffPct)}%`,
        remainingSec: Number(this.shipSpeedBuffTimer.toFixed(1)),
        colorHex: '#38bdf8',
      });
    }
    return pills;
  }

  public toHudState(): FighterHudState {
    const form = this.currentForm;
    const skills = this.activeSkills;
    const maxCooldowns: Record<SkillSlot, number> = {
      U_neutral: skills.U_neutral.cd ?? 3,
      W_U: skills.W_U.cd ?? 4,
      S_U: skills.S_U.cd ?? 4,
      I_neutral: skills.I_neutral.cd ?? 5.5,
      W_I: skills.W_I.cd ?? 6.5,
      S_I: skills.S_I.cd ?? 6.0,
      O_ult: skills.O_ult.cd ?? 25,
    };

    let formName = form.name;
    if (this.isLuffyFighter() && this.isGear4Active()) {
      formName =
        this.subMode === 'boundman' ? 'Gear 4: Boundman' : 'Gear 4: Snakeman';
    }

    const fr = this.followReady;
    return {
      slot: this.slot,
      passive:this.passiveStatus,
      step:this.stepStatus,
      hold:this.activeAttack?.targeted?.heldMs,
      followUp: fr && this.follow ? { band: this.follow.band, charges: this.follow.charges,
        sec: Math.max(0, Math.round((this.follow.untilMs - performance.now()) / 100) / 10) } : null,
      recasts: this.recastStatus(),
      characterId: this.spec.id,
      name: this.customUniversal
        ? `${this.spec.name} (3D)`
        : this.customVrm
          ? `${this.spec.name} (.VRM)`
          : this.spec.name,
      title: this.spec.title,
      bounty: this.spec.bounty,
      hp: Math.max(0, Math.round(this.hp)),
      trailHp: Math.max(0, Math.round(this.trailHp)),
      maxHp: this.maxHp,
      formHpBonusPct: getFormHpBonusPct(this.formIndex),
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      haki: Math.round(this.haki),
      maxHaki: this.maxHaki,
      rage: Math.round(this.rage),
      maxRage: this.maxRage,
      rageBars: getFilledRageBars(this.rage),
      isAwakened: this.isAwakened,
      desperationReady: this.desperationReady,
      desperationUsed: this.desperationUsed,
      comboFinisherReady: this.comboFinisherReady,
      formIndex: this.formIndex,
      formName,
      formId: form.id,
      subMode: this.subMode,
      state: this.state,
      comboCount: this.comboHitCount,
      comboDamage: Math.round(this.comboDamage),
      lastMoveLabel: this.lastMoveLabel,
      roundsWon: this.roundsWon,
      cooldowns: { ...this.cooldowns },
      maxCooldowns,
      isBlocking: this.isBlocking,
      isBurning: this.burnTimer > 0,
      isWet: this.wetTimer > 0,
      peakFormName: this.spec.forms[this.peakFormIndex]?.name ?? form.name,
      totalDamageDealt: Math.round(this.totalDamageDealt),
      maxCombo: this.maxCombo,
      skillEnergy: Math.round(this.skillEnergy),
      maxSkillEnergy: this.maxSkillEnergy,
      equippedSkinId: this.equippedSkinId,
      critRatePct: this.effectiveCombatStats.critRatePct,
      critPassiveName: this.effectiveCombatStats.critPassive.name,
      equippedRuneCount: this.equippedRuneIds.filter(Boolean).length,
      customSkills: this.getActiveCustomSkills()
        .map((binding) => {
          const sk = getCustomSkillById(binding.skillId);
          if (!sk) return null;
          return {
            skillId: sk.id,
            keyCode: binding.keyCode,
            name: sk.name,
            cooldown: Number((this.customSkillCooldowns[sk.id] ?? 0).toFixed(1)),
            maxCooldown: sk.cd,
            rageCost:
              !usesRageForSkills(this.spec.id) ? 0 :
              this.isMobaHero && sk.rageCost > 0 && sk.rageCost < 240
                ? Math.max(20, Math.round(sk.rageCost * 0.4))
                : sk.rageCost,
            accentHex: sk.accentHex,
            rarity: sk.rarity,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
      equippedComboTechs: [...this.equippedComboTechs],
      scrollIds: this.equippedScrollIds,
    };
  }

  private rubberMotion(route:MouseRoute, beat:number, last:boolean):SkillMotionStyle {
    const opening:SkillMotionStyle[]=['combo_jab_right','combo_hook_left','combo_uppercut',
      'combo_spin_backfist','rocket_slingshot','corkscrew_rifle'];
    const finish:SkillMotionStyle[]=['corkscrew_rifle','spin_tornado','combo_uppercut',
      'gatling_storm','combo_apex_smash','twin_bazooka'];
    return (last ? finish : opening)[chainBeat(this.spec.id,this.formIndex,route,beat,last,this.subMode==='snakeman').variant];
  }

  private playElasticBeat(atk:ActiveAttackData,route:MouseRoute,beat:number,aim:THREE.Vector3) {
    if (!this.elasticLimbs) return;
    const last=beat===(atk.totalHits??1)-1;
    const motion=this.rubberMotion(route,beat,last);
    const mode=this.getFormSyncProfile().luffyFormMode??'base';
    const {side}=chainBeat(this.spec.id,this.formIndex,route,beat,last,this.subMode==='snakeman');
    const yaw=this.aimDirector?this.castAimYaw:this.facingYaw;
    const distance=(aim.x-this.position.x)*Math.sin(yaw)+(aim.z-this.position.z)*Math.cos(yaw);
    const max=this.isMobaHero?mobaAttackReach(atk.range):atk.range;
    const reach=(atk.mousePreviewReach??THREE.MathUtils.clamp(distance,1.8,max))/Math.max(.1,this.elasticLimbs.group.scale.z);
    const duration=last ? .24 : atk.hitInterval;
    const giant=mode==='gear3', snake=mode==='snakeman', spring=mode==='boundman';
    atk.motionStyle=motion;
    atk.strikeSide=side;
    this.customUniversal?.playClip('skill',{motionStyle:motion,strikeSide:side,comboStep:beat,
      durationSec:duration+(last ? .15 : .02),retrigger:true});
    if (motion==='gatling_storm') {
      this.startLuffyGatlingStorm({durationSec:.26,reach,targetDistance:reach,aimedStorm:true,
        formTier:this.getLuffyVisualFormTier(),formMode:mode,isAwakened:mode==='gear2',
        pattern:snake?'mamba_zigzag':'forward',fistScaleMultiplier:giant?4.8:1.3});
    } else {
      const twin=motion==='twin_bazooka'||motion==='rocket_slingshot';
      const spin=motion==='spin_tornado'||motion==='combo_spin_backfist';
      const smash=motion==='combo_apex_smash';
      this.triggerLuffyElasticStretch({
        limb:twin?'bothArms':side===1?'rightArm':'leftArm',
        reach:reach*(last?1:.86+.04*(beat%3)), startupSec:last ? .025 : .014,
        activeSec:last ? .145 : duration*.58, recoverySec:last ? .18 : duration*.34,
        formMode:mode, giantScale:(giant?4.7:spring?3.1:mode==='gear5'?2.65:1.52)*(last?1.24:.88),
        hakiCoated:!this.isPreTimeskipLuffy() && mode!=='gear5' && (last||giant||spring||snake),
        flaming:mode==='gear2',spin360:spin,corkscrew:motion==='corkscrew_rifle',
        overheadSlam:smash,rearPullBazooka:motion==='twin_bazooka',
        rocketSlingshot:motion==='rocket_slingshot',boundmanCompress:spring,
        snakemanBends:snake?2+(route.left+route.right+beat)%4:0, kingCobraCoil:snake&&last&&route.right===6,
        onAirPopBend:snake?this.handleSnakemanAirPopBend:undefined,
      },this.getLuffyVisualFormTier());
    }
    if (route.right===3 && last && !atk.mousePreviewReach && this.isGrounded) this.velocity.y=5.4;
    this.squashX=last?1.12:1.04;
    this.squashY=last ? .88 : .96;
    if(last || beat===0) this.sound.playRubberSnap();
  }

  private resolveCustomSkillMotionStyle(skill: CustomSkillSpec): SkillMotionStyle {
    if (skill.route) {
      const style = HERO_STROKES[this.spec.id]?.[0] ?? 'fist';
      const {variant}=chainBeat(this.spec.id,this.formIndex,skill.route,0,false,this.subMode==='snakeman');
      if (this.isLuffyFighter()) return this.rubberMotion(skill.route,0,false);
      return CHAIN_MOTIONS[style][variant];
    }
    return resolveCustomSkillMotionStyleForHero(skill, {
      isLuffy: this.isLuffyFighter(),
      isSanji: this.isSanjiFighter(),
      isSword: this.isSwordFighter(),
    });
  }

  private dispatchCustomSkillVisuals(
    skill: CustomSkillSpec,
    targetPos: THREE.Vector3,
    vfx: VFXManager,
    projectiles: ProjectileManager,
    sound: SoundManager,
    isPreview: boolean
  ): SkillMotionStyle {
    const accentNum = parseInt(skill.accentHex.replace('#', ''), 16) || 0xf43f5e;
    const secNum = parseInt(skill.secondaryHex.replace('#', ''), 16) || 0xfef08a;
    this.getForwardVector(_fwd);
    const origin = _tmpOrigin.copy(this.position).setY(this.position.y + 1.85);
    const motionStyle = this.resolveCustomSkillMotionStyle(skill);
    if (skill.id === 'cskill_luffy_g5_kaminari_hurl') {
      this.drawKaminariWindup(vfx, targetPos, .12, !isPreview);
      sound.playHakiClash();
      return 'beam_cast';
    }
    // The cast only nudges the camera; the big shake belongs to the blow that lands.
    const shake = (amount: number) => this.cb.onCameraTrauma(amount * (skill.rageCost >= 100 ? 0.6 : 0.3));
    if (skill.route) {
      origin.y = this.position.y + THREE.MathUtils.clamp(this.getRenderedWorldHeight() * 0.52, 1.6, 3.6);
      vfx.spawnChainOpener(this.spec.id, origin, this.facingYaw, this.getFormAccentHex(), skill.route, this.getFormSyncProfile());
      if (skill.route.right >= 5) sound.playPunchHeavy();
      else sound.playDash();
      return motionStyle;
    }

    switch (skill.vfxArchetype) {
      case 'black_mamba_triangle':
        vfx.spawnBlackMambaTriangleBarrage(this.position, targetPos, accentNum, secNum);
        sound.playHakiClash();
        if (!isPreview) shake(0.62);
        break;
      case 'king_cobra_coil':
        vfx.spawnKingCobraCoil(this.position, targetPos, accentNum, secNum);
        projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'python_homing',
          origin,
          direction: _fwd,
          speed: 28,
          radius: 1.5,
          damage: isPreview ? 0 : Math.round(skill.damage * 0.35),
          knockback: 20,
          color: accentNum,
          homingBends: 4,
          hakiLightning: true,
        });
        sound.playHakiClash();
        if (!isPreview) shake(0.68);
        break;
      case 'meteor_volcano':
        vfx.spawnMeteorVolcanoRain(targetPos, accentNum, secNum);
        sound.playTransformBurst(2);
        if (!isPreview) {
          this.cb.onGroundImpact?.(targetPos, 5.2, accentNum);
          shake(0.65);
        }
        break;
      case 'glacial_ice_age':
        if (skill.id.includes('ocean') || this.spec.id === 'jinbe_tide') {
          vfx.spawnWaterVortexSurge(this.position, targetPos, accentNum);
        } else {
          vfx.spawnGlacialIceSpikes(targetPos, accentNum);
        }
        sound.playWaterSplash();
        if (!isPreview) shake(0.52);
        break;
      case 'kizaru_laser_rain':
        vfx.spawnPhotonLaserRain(targetPos, accentNum);
        sound.playHakiClash();
        if (!isPreview) shake(0.56);
        break;
      case 'dragon_slash_vortex':
        vfx.spawnDragonSlashVortex(this.position, this.facingYaw, accentNum, secNum);
        projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'dragon_slash',
          origin,
          direction: _fwd,
          speed: 26,
          radius: 2.0,
          damage: isPreview ? 0 : Math.round(skill.damage * 0.35),
          knockback: 18,
          color: accentNum,
          guardBreak: Boolean(skill.guardBreak),
          hakiLightning: true,
        });
        sound.playSwordSlash();
        if (!isPreview) shake(0.52);
        break;
      case 'rankyaku_tempest':
        vfx.spawnRankyakuTempest(this.position, this.facingYaw, accentNum, secNum);
        projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'crescent_slash',
          origin,
          direction: _fwd,
          speed: 27,
          radius: 1.7,
          damage: isPreview ? 0 : Math.round(skill.damage * 0.35),
          knockback: 15,
          color: accentNum,
        });
        sound.playSwordSlash();
        if (!isPreview) shake(0.46);
        break;
      case 'haoshoku_sky_split':
        vfx.spawnConquerorSkySplit(this.position, targetPos, accentNum);
        sound.playTransformBurst(3);
        if (!isPreview) {
          shake(0.72);
          this.cb.onImpactFrame('bw', 55);
        }
        break;
      case 'galaxy_impact_dome':
        vfx.spawnGalaxyImpactDome(targetPos, accentNum, secNum);
        sound.playTransformBurst(3);
        if (!isPreview) {
          this.cb.onGroundImpact?.(targetPos, 6.2, accentNum);
          shake(0.78);
          this.cb.onImpactFrame('bw', 65);
        }
        break;
      case 'quake_sea_shatter':
        vfx.spawnQuakeAirShatter(targetPos, accentNum, secNum);
        sound.playTransformBurst(3);
        if (!isPreview) {
          this.cb.onGroundImpact?.(targetPos, 6.6, secNum);
          shake(0.78);
          this.cb.onImpactFrame('bw', 65);
        }
        break;
      case 'ope_gamma_room':
        vfx.spawnOpeSurgicalRoom(targetPos, this.facingYaw, accentNum, secNum);
        sound.playSwordSlash();
        if (!isPreview) shake(0.54);
        break;
      case 'gear5_dawn_star':
        vfx.spawnGear5DawnStarBurst(this.position, targetPos, accentNum);
        sound.playRubberSnap();
        if (!isPreview) {
          shake(0.7);
          this.cb.onImpactFrame('invert', 60);
        }
        break;
      case 'ragnir_thunder_fall':
        vfx.spawnRagnirThunderFall(targetPos, accentNum, secNum);
        sound.playTransformBurst(3);
        if (!isPreview) {
          this.cb.onGroundImpact?.(targetPos, 5.5, accentNum);
          shake(0.7);
        }
        break;
      case 'birdcage_thread_storm':
        vfx.spawnBirdcageThreadStorm(targetPos, accentNum, secNum);
        sound.playSwordSlash();
        if (!isPreview) shake(0.55);
        break;
      case 'ifrit_hell_spiral':
        vfx.spawnIfritPlasmaHelix(this.position, targetPos, accentNum, secNum);
        sound.playFireWhoosh();
        if (!isPreview) shake(0.55);
        break;
      case 'phoenix_blue_nova':
        vfx.spawnPhoenixWingNova(this.position, this.facingYaw, accentNum, secNum);
        sound.playFireWhoosh();
        if (!isPreview) shake(0.55);
        break;
      case 'rokushiki_shigan_blitz':
        vfx.spawnShiganCrimsonBlitz(this.position, targetPos, this.facingYaw, accentNum, secNum);
        sound.playPunchHeavy();
        if (!isPreview) shake(0.52);
        break;
      case 'red_hawk_meteor':
      default:
        vfx.spawnSpiralFireTunnel(this.position, this.facingYaw, accentNum, 9);
        vfx.spawnFireExplosion(targetPos, accentNum, 1.35);
        if (!this.isPreTimeskipLuffy()) {
          vfx.spawnHakiLightningBurst(targetPos, 8, secNum);
        } else {
          vfx.spawnSteamOrNikaClouds(targetPos, 6, 0xffffff, 2.8);
        }
        projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'fire_beam',
          origin,
          direction: _fwd,
          speed: 27,
          radius: 1.55,
          damage: isPreview ? 0 : Math.round(skill.damage * 0.35),
          knockback: 18,
          color: accentNum,
          burn: true,
          guardBreak: true,
        });
        sound.playFireWhoosh();
        if (!isPreview) shake(0.54);
        break;
    }

    if (this.elasticLimbs) {
      const customProfile = this.getFormSyncProfile();
      const luffyTier = this.getLuffyVisualFormTier();
      const luffyMode = customProfile.luffyFormMode ?? 'base';
      const renderedHeight = this.getRenderedWorldHeight();
      const isSnakemanMode = luffyMode === 'snakeman';
      const isBoundmanMode = luffyMode === 'boundman';
      const isGear5Mode = luffyMode === 'gear5';
      const isGear2Mode = luffyMode === 'gear2';
      if (skill.vfxArchetype === 'black_mamba_triangle') {
        this.startLuffyGatlingStorm({
          durationSec: 0.48,
          reach: 12.0,
          formTier: Math.max(luffyTier, 3),
          formMode: luffyMode,
          isAwakened: false,
          fistScaleMultiplier: isBoundmanMode ? 2.85 : 1.8,
          pattern: isBoundmanMode ? 'forward' : 'mamba_zigzag',
          targetDistance: Math.min(11, Math.max(3.6, this.position.distanceTo(targetPos))),
          hakiCoated: !this.isPreTimeskipLuffy(),
        });
      } else if (motionStyle !== 'soru_blink') {
        const isKingCobraArchetype = skill.vfxArchetype === 'king_cobra_coil';
        const snakemanBends = isSnakemanMode ? (isKingCobraArchetype ? 3 : 2) : 0;
        this.triggerLuffyElasticStretch(
          {
            limb: skill.vfxArchetype === 'quake_sea_shatter' ? 'bothArms' : 'rightArm',
            reach: isPreview ? 5.2 : Math.min(9.8, skill.range),
            startupSec: 0.12,
            activeSec: 0.34,
            recoverySec: 0.26,
            formMode: luffyMode,
            renderedHeight,
            giantScale:
              skill.vfxArchetype === 'galaxy_impact_dome'
                ? 4.6
                : isKingCobraArchetype || skill.vfxArchetype === 'gear5_dawn_star'
                  ? isBoundmanMode
                    ? 4.2
                    : 2.8
                  : this.isGear3Active()
                    ? 5.0
                    : isBoundmanMode
                      ? 3.75
                      : 1.85,
            hakiCoated: isGear5Mode
              ? false
              : isBoundmanMode || isSnakemanMode
                ? true
                : !this.isPreTimeskipLuffy() && (Boolean(skill.hakiLightning) || luffyTier >= 2),
            flaming: isGear2Mode || ((luffyMode === 'base' || luffyMode === 'gear3') && Boolean(skill.burn)),
            flameHex: isGear2Mode ? 0xff6b8b : accentNum,
            boundmanCompress: isBoundmanMode,
            snakemanBends,
            kingCobraCoil: isSnakemanMode && isKingCobraArchetype,
            onAirPopBend: snakemanBends > 0 ? this.handleSnakemanAirPopBend : undefined,
            corkscrew: motionStyle === 'corkscrew_rifle',
            overheadSlam: motionStyle === 'sky_meteor_drop',
            spin360: motionStyle === 'spin_tornado',
          },
          luffyTier
        );
      }
    }

    vfx.spawnDeluxeSkillBurst(
      this.position,
      this.facingYaw,
      accentNum,
      secNum,
      skill.rageCost >= 100 ? 3 : 2
    );
    return motionStyle;
  }

  /**
   * Live 3D Showcase Studio Preview for any Custom or Per-Form Skill — works without a target dummy,
   * keeping the fighter anchored on the pedestal while firing full pose choreography + anime 3D VFX!
   */
  public previewCustomSkill(
    skillId: string,
    vfx: VFXManager = this.vfx,
    projectiles: ProjectileManager = this.projectiles,
    sound: SoundManager = this.sound,
    remoteTarget?: THREE.Vector3
  ): boolean {
    const skill = mixedById.get(skillId) ?? getCustomSkillById(skillId);
    if (!skill || skill.packTier) return false;
    if (remoteTarget && !skill.route) return false;

    this.getForwardVector(_fwd);
    const previewReach = remoteTarget ? THREE.MathUtils.clamp(
      (remoteTarget.x - this.position.x) * _fwd.x + (remoteTarget.z - this.position.z) * _fwd.z,
      1.6, this.isMobaHero ? mobaAttackReach(skill.range) : skill.range
    ) : 4.2;
    _tmpPreviewTarget.copy(this.position).addScaledVector(_fwd, previewReach);
    if (remoteTarget) {
      this.castAimPos.copy(_tmpPreviewTarget);
      this.castAimOrigin.copy(this.position);
      this.castAimYaw = this.facingYaw;
    }
    this.velocity.set(0, 0, 0);
    this.state = 'skill';
    this.lastMoveLabel = skill.name;

    const motionStyle = this.dispatchCustomSkillVisuals(
      skill,
      _tmpPreviewTarget,
      vfx,
      projectiles,
      sound,
      true
    );
    // Keep horizontal blink/dive off during turntable preview so character stays centered on stage
    const previewMotion: SkillMotionStyle =
      motionStyle === 'soru_blink'
        ? 'thunder_bagua_blitz'
        : motionStyle === 'sky_meteor_drop'
          ? 'combo_apex_smash'
          : motionStyle;
    const previewStrikeSide = skill.route ? chainBeat(this.spec.id,this.formIndex,skill.route,0,false,this.subMode==='snakeman').side : resolveDefaultStrikeSideForStyle(previewMotion);
    const timing = skill.route ? chainTiming(this.spec.id, skill.route, skill.hits) : undefined;

    this.activeAttack = {
      label: skill.name,
      isSkill: true,
      isUltimate: false,
      isCustomSkill: true,
      mouseRoute: skill.route,
      mousePreviewReach: skill.route ? previewReach : undefined,
      motionStyle: previewMotion,
      blinkExecuted: true,
      diveExecuted: true,
      damage: 0,
      range: skill.range,
      knockback: 0,
      launchY: 0,
      guardDamage: 0,
      hakiGain: 0,
      unblockable: false,
      guardBreak: false,
      superArmor: true,
      burn: Boolean(skill.burn),
      hakiLightning: !this.isPreTimeskipLuffy() && Boolean(skill.hakiLightning),
      groundSlam: false,
      groundSlamTriggered: true,
      hitstopKey: 'light',
      startupSec: timing?.startup ?? 0.1,
      activeSec: timing?.active ?? 0.42,
      recoverySec: 0.24,
      elapsed: 0,
      hitsRemaining: 0,
      hitInterval: timing?.interval ?? 0.1,
      nextHitTime: 99,
      didHitEnemy: false,
      projectileFired: true,
      reflectsProjectiles: false,
      limbStretch: 'none',
      strikeSide: previewStrikeSide,
      strikeApexVfxFired: false,
      totalHits: Math.max(1, Math.min(10, skill.hits)),
      multiHitVfxTickIndex: 0,
    };

    this.customUniversal?.playClip('skill', {
      durationSec: this.activeAttack.startupSec + this.activeAttack.activeSec + 0.24,
      comboStep: 0,
      retrigger: true,
      motionStyle: this.activeAttack.motionStyle,
      strikeSide: this.activeAttack.strikeSide,
    });
    return true;
  }

  /**
   * Executes ANY unlimited custom-key or per-form skill bought & equipped on this fighter,
   * triggering its unique anime 3D VFX archetype, combat hitbox, cooldown & rage cost!
   */
  public startCustomSkill(
    skillId: string,
    opponentPos: THREE.Vector3,
    trainingInfiniteCooldowns: boolean,
    trainingInfiniteRage = false,
    mouseBinding?: CustomSkillBinding
  ): boolean {
    if (this.silenceSec>0) return false;
    const canCancelBasic =
      this.state === 'attack' &&
      this.activeAttack &&
      !this.activeAttack.isSkill &&
      !this.activeAttack.isUltimate;
    if (!this.canAct() && !canCancelBasic) return false;

    const skill = mixedById.get(skillId) ?? getCustomSkillById(skillId);
    if (!skill || skill.packTier) return false;
    const binding = this.getActiveCustomSkills().find(b => b.skillId === skillId) ??
      (skill.route && mouseBinding?.keyCode === skill.route.key && mouseBinding.skillId === skill.id
        ? mouseBinding : undefined);
    if (!binding) return false;

    const cdLeft = this.customSkillCooldowns[skill.id] ?? 0;
    if (!trainingInfiniteCooldowns && cdLeft > 0.05) {
      this.emitThrottledStatusText(`CD ${cdLeft.toFixed(1)}s`, '#94a3b8', 0.82, 1500, `cd_${skill.id}`);
      return false;
    }

    const effRageCost = !usesRageForSkills(this.spec.id) ? 0 :
      this.isMobaHero && skill.rageCost > 0 && skill.rageCost < 240
        ? Math.max(20, Math.round(skill.rageCost * 0.4))
        : skill.rageCost;

    if (!trainingInfiniteRage && effRageCost > 0 && this.rage < effRageCost) {
      this.emitThrottledStatusText('THIẾU NỘ!', '#f59e0b', 0.9, 1500, 'no_rage');
      return false;
    }

    const energyCost = effRageCost === 0 ? 18 : 0;
    if (!trainingInfiniteCooldowns && energyCost > 0 && this.skillEnergy < energyCost) {
      this.emitThrottledStatusText('THIẾU NĂNG LƯỢNG', '#38bdf8', 0.85, 1500, 'no_energy');
      return false;
    }

    if (!trainingInfiniteRage && effRageCost > 0) {
      this.rage = Math.max(0, this.rage - effRageCost);
    }
    if (!trainingInfiniteCooldowns && energyCost > 0) {
      this.skillEnergy = Math.max(0, this.skillEnergy - energyCost);
    }

    const steadyCamera = skill.id === 'cskill_luffy_g5_kaminari_hurl';
    opponentPos = this.beginAim(
      opponentPos, mobaAttackReach(skill.range ?? skill.aoeRadius ?? 9),
      steadyCamera, steadyCamera
    );
    this.faceTarget(opponentPos);
    if (steadyCamera) {
      this.castAimPos.copy(opponentPos);
      this.castAimYaw = this.facingYaw;
    }
    const effStats = this.effectiveCombatStats;
    const hasteMult = Math.max(0.55, 1 - (this.isMobaHero ? this.riftHaste : effStats.cooldownHastePct) / 100);
    this.customSkillCooldowns[skill.id] = trainingInfiniteCooldowns
      ? 0.25
      : Number((skill.cd * hasteMult).toFixed(2));

    this.getForwardVector(_fwd);
    this.state = 'skill';
    this.lastMoveLabel = skill.name;
    this.comboChain = [];

    const motionStyle = this.dispatchCustomSkillVisuals(
      skill,
      opponentPos,
      this.vfx,
      this.projectiles,
      this.sound,
      false
    );
    this.sound.playHeroSkillCast(
      resolveHeroAudioArchetype(this.spec.id, motionStyle),
      effRageCost >= 240 ? 'ult' : effRageCost >= 100 ? 'super' : 'ex',
      this.spec.id
    );

    if (steadyCamera) {
      this.velocity.x = this.velocity.z = 0;
    } else if (skill.route) {
      const drive = this.elasticLimbs ? [16,7,10,4,5,13][skill.route.left-1]
        : skill.route.right === 1 ? 20 : skill.route.right === 5 ? 5 : 10;
      const strafe=this.elasticLimbs && (skill.route.left===2 || skill.route.left===4)
        ? (skill.route.left===2?6:-6) : 0;
      this.velocity.x = _fwd.x * drive+_fwd.z*strafe;
      this.velocity.z = _fwd.z * drive-_fwd.x*strafe;
    } else if (motionStyle === 'sky_meteor_drop') {
      this.velocity.x = _fwd.x * 10;
      this.velocity.z = _fwd.z * 10;
      this.velocity.y = 22.5;
      this.vfx.spawnSkyWalkRings(
        this.position,
        this.isSanjiFighter() && this.formIndex >= 2 ? 0x38bdf8 : this.getFormAccentHex()
      );
    } else if (motionStyle === 'thunder_bagua_blitz') {
      this.velocity.x = _fwd.x * 26;
      this.velocity.z = _fwd.z * 26;
    } else {
      this.velocity.x = _fwd.x * 11.5;
      this.velocity.z = _fwd.z * 11.5;
    }

    const en = getAppLanguage() === 'en';
    const title = en ? skill.nameEn : skill.name;
    const signature = skill.route && HERO_CHAINS[this.spec.id]?.[en ? 1 : 0];
    this.cb.onFloatingText(this.position, title.toUpperCase(), skill.accentHex, 1.12, signature);
    this.cb.onLogInput?.(this.slot, binding.keyCode.startsWith('Mouse')
      ? mouseSequenceLabel(binding.keyCode, en) : binding.keyCode.replace(/^Key|^Digit/, ''), title);

    const hits = Math.max(1, Math.min(10, skill.hits));
    const timing = skill.route ? chainTiming(this.spec.id, skill.route, hits) : undefined;
    const customStartup = timing?.startup ?? (motionStyle === 'sky_meteor_drop' ? 0.46 : 0.12);
    const activeDuration = timing?.active ?? (hits > 1 ? 0.44 : 0.26);
    const customStrikeSide = skill.route ? chainBeat(this.spec.id,this.formIndex,skill.route,0,false,this.subMode==='snakeman').side : resolveDefaultStrikeSideForStyle(motionStyle);
    const customAccentNum = skill.route ? strikeColor(this.spec.id, this.getFormSyncProfile())
      : parseInt(skill.accentHex.replace('#', ''), 16) || this.getFormAccentHex();
    const customArcOrigin = _tmpOrigin.copy(this.position).setY(this.position.y + 1.8);
    if ((this.spec.id as string) === 'loki_elbaf') {
      const lokiHScale = THREE.MathUtils.clamp(this.getRenderedWorldHeight() / 3.2, 1.3, 2.25);
      if (this.formIndex <= 1) {
        this.vfx.spawnLokiRagnirCleaveArc(customArcOrigin, this.facingYaw, customStrikeSide, {
          formIndex: this.formIndex,
          isHeavy: true,
          isFinisher: skill.rageCost >= 100,
          scale: lokiHScale,
          motionStyle,
        });
      } else {
        this.vfx.spawnNidhoggrClawRend(customArcOrigin, this.facingYaw, customStrikeSide, {
          formIndex: this.formIndex,
          isHeavy: true,
          isFinisher: skill.rageCost >= 100,
          scale: lokiHScale,
          motionStyle,
        });
      }
    } else if (!skill.route && !steadyCamera) {
      this.vfx.spawnComboPunchArc(
        customArcOrigin,
        this.facingYaw,
        customStrikeSide,
        customAccentNum,
        true,
        motionStyle
      );
    }

    this.activeAttack = {
      label: skill.name,
      isSkill: true,
      isUltimate: false,
      isCustomSkill: true,
      steadyCamera,
      mouseRoute: skill.route,
      motionStyle,
      blinkExecuted: !!skill.route,
      diveExecuted: false,
      lastSkyRingTime: 0,
      damage: steadyCamera ? skill.damage : skill.damage / hits,
      range: Math.max(skill.range, skill.aoeRadius),
      knockback: skill.knockback,
      launchY: skill.route ? (skill.route.right === 3 ? 11 : 3.5) :
        skill.vfxArchetype === 'galaxy_impact_dome' || skill.vfxArchetype === 'quake_sea_shatter'
          ? 9.5
          : 5.8,
      guardDamage: skill.guardBreak ? 95 : 42,
      hakiGain: skill.rageCost === 0 ? 12 : 4,
      unblockable: Boolean(skill.unblockable),
      guardBreak: Boolean(skill.guardBreak),
      superArmor: true,
      burn: Boolean(skill.burn),
      hakiLightning: !this.isPreTimeskipLuffy() && Boolean(skill.hakiLightning),
      groundSlam: !steadyCamera && (skill.route ? skill.route.right === 5 :
        skill.vfxArchetype === 'meteor_volcano' ||
        skill.vfxArchetype === 'galaxy_impact_dome' ||
        skill.vfxArchetype === 'quake_sea_shatter' ||
        skill.vfxArchetype === 'ragnir_thunder_fall'),
      groundSlamTriggered: false,
      hitstopKey: skill.rageCost >= 100 ? 'skill' : 'heavy',
      startupSec: customStartup,
      activeSec: activeDuration,
      recoverySec: 0.26,
      elapsed: 0,
      hitsRemaining: steadyCamera ? 0 : hits,
      hitInterval: timing?.interval ?? (hits > 1 ? Math.max(0.04, 0.36 / hits) : 0.12),
      nextHitTime: 0,
      didHitEnemy: false,
      projectileFired: !steadyCamera,
      reflectsProjectiles: false,
      limbStretch: 'none',
      strikeSide: customStrikeSide,
      strikeApexVfxFired: false,
      totalHits: hits,
      multiHitVfxTickIndex: 0,
    };

    this.customUniversal?.playClip('skill', {
      durationSec: customStartup + activeDuration + 0.26,
      comboStep: 0,
      retrigger: true,
      motionStyle: this.activeAttack.motionStyle,
      strikeSide: this.activeAttack.strikeSide,
    });

    return true;
  }
}
