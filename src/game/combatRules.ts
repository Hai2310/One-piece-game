import type {
  AwakenReadyTier,
  CharacterId,
  CharacterSpec,
  ConditionalSkillId,
  FormSpec,
  Gear4SubMode,
  SkillSlot,
  SkillSpec,
  StageId,
  WeatherId,
} from './types';
import { ALL_FIGHTER_IDS, getScrollById, type ScrollSlot } from '../../shared/economyCatalog';

export const MAX_RAGE = 300;
export const RAGE_BAR_SIZE = 100;
export const AWAKENING_HP_RATIO = 0.35;
export const DESPERATION_HP_RATIO = 0.15;
export const COMBO_FINISHER_MIN_HITS = 20;

export type RageEventKind = 'hit_landed' | 'hit_taken' | 'guard' | 'perfect_guard';

/**
 * Computes Rage gain on the 0-300 3-Bar Rage Gauge:
 * - Hit landed: +6
 * - Hit taken: +9
 * - Normal Guard: +3
 * - Perfect Guard: +15
 * Multiplied by 1.5x when the fighter is in Crisis Awakening ("THỨC TỈNH", HP <= 35%).
 */
export function computeRageGain(event: RageEventKind, isAwakened: boolean): number {
  const base =
    event === 'hit_landed'
      ? 6
      : event === 'hit_taken'
        ? 9
        : event === 'guard'
          ? 3
          : 15;
  return isAwakened ? Math.round(base * 1.5 * 10) / 10 : base;
}

export function getFilledRageBars(rage: number): 0 | 1 | 2 | 3 {
  const clamped = Math.max(0, Math.min(MAX_RAGE, rage));
  return Math.min(3, Math.floor(clamped / RAGE_BAR_SIZE)) as 0 | 1 | 2 | 3;
}

export interface ThresholdStatus {
  isAwakened: boolean;
  justAwakened: boolean;
  desperationReady: boolean;
  justUnlockedDesperation: boolean;
}

export function evaluateHpThresholds(
  hp: number,
  maxHp: number,
  wasAwakened: boolean,
  wasDesperationReady: boolean,
  desperationUsed: boolean
): ThresholdStatus {
  const ratio = maxHp > 0 ? hp / maxHp : 1;
  const alive = hp > 0;
  // Once Crisis Awakening triggers in a round, it stays active until round reset
  const isAwakened = alive && (wasAwakened || ratio <= AWAKENING_HP_RATIO);
  const desperationReady =
    alive && !desperationUsed && (wasDesperationReady || ratio <= DESPERATION_HP_RATIO);

  return {
    isAwakened,
    justAwakened: isAwakened && !wasAwakened,
    desperationReady,
    justUnlockedDesperation: desperationReady && !wasDesperationReady,
  };
}

export function canUseConditionalSkill(
  id: ConditionalSkillId,
  opts: {
    rage: number;
    isAwakened: boolean;
    desperationReady: boolean;
    desperationUsed: boolean;
    comboCount: number;
    trainingInfiniteRage?: boolean;
  }
): { allowed: boolean; rageCost: number; reason?: string } {
  if (id === 'Y_awakened') {
    if (!opts.isAwakened) {
      return { allowed: false, rageCost: 100, reason: 'need_awakening_35_hp' };
    }
    if (!opts.trainingInfiniteRage && opts.rage < 100) {
      return { allowed: false, rageCost: 100, reason: 'need_1_rage_bar' };
    }
    return { allowed: true, rageCost: 100 };
  }
  if (id === 'P_desperation') {
    if (opts.desperationUsed) {
      return { allowed: false, rageCost: 0, reason: 'already_used' };
    }
    if (!opts.desperationReady) {
      return { allowed: false, rageCost: 0, reason: 'need_desperation_15_hp' };
    }
    return { allowed: true, rageCost: 0 };
  }
  // F_finisher
  if (opts.comboCount < COMBO_FINISHER_MIN_HITS) {
    return { allowed: false, rageCost: 0, reason: 'need_20_combo' };
  }
  return { allowed: true, rageCost: 0 };
}

export type BufferedActionType =
  | 'light'
  | 'heavy'
  | 'skill1'
  | 'skill2'
  | 'ult'
  | 'awakened_super'
  | 'desperation'
  | 'combo_finisher'
  | 'dash'
  | 'jump'
  | 'guard'
  | 'conqueror_burst'
  | 'guard_counter';

export interface BufferedInput {
  action: BufferedActionType;
  timestampMs: number;
  forwardHeld: boolean;
  backHeld: boolean;
  airborne: boolean;
}

export class InputBufferQueue {
  private entries: BufferedInput[] = [];
  private readonly windowMs: number;

  constructor(windowMs = 180) {
    this.windowMs = windowMs;
  }

  push(input: BufferedInput): void {
    this.prune(input.timestampMs);
    this.entries.push(input);
  }

  prune(nowMs: number): void {
    const cutoff = nowMs - this.windowMs;
    while (this.entries.length > 0 && this.entries[0].timestampMs < cutoff) {
      this.entries.shift();
    }
  }

  consume(
    nowMs: number,
    predicate?: (entry: BufferedInput) => boolean
  ): BufferedInput | null {
    this.prune(nowMs);
    for (let i = 0; i < this.entries.length; i++) {
      if (!predicate || predicate(this.entries[i])) {
        const [item] = this.entries.splice(i, 1);
        return item;
      }
    }
    return null;
  }

  peekRecent(nowMs: number, action: BufferedActionType, maxAgeMs: number): boolean {
    this.prune(nowMs);
    return this.entries.some(
      (e) => e.action === action && nowMs - e.timestampMs <= maxAgeMs
    );
  }

  clear(): void {
    this.entries.length = 0;
  }

  get length(): number {
    return this.entries.length;
  }
}

export function resolveDirectionalSkillSlot(
  baseAction: 'skill1' | 'skill2' | 'ult',
  forwardHeld: boolean,
  backHeld: boolean
): SkillSlot {
  if (baseAction === 'ult') return 'O_ult';
  if (baseAction === 'skill1') {
    if (forwardHeld) return 'W_U';
    if (backHeld) return 'S_U';
    return 'U_neutral';
  }
  if (forwardHeld) return 'W_I';
  if (backHeld) return 'S_I';
  return 'I_neutral';
}

export function getSkillRageCost(slot: SkillSlot, spec?: SkillSpec): number {
  if (spec?.rageCost !== undefined) return spec.rageCost;
  if (slot === 'O_ult') return 300;
  if (slot === 'I_neutral' || slot === 'W_I') return 200;
  if (slot === 'U_neutral') return 100;
  return 0;
}

/** 3v3 MOBA skills cost less rage so combos flow faster, with each ultimate using its authored cost. */
export function getMobaSkillRageCost(slot: SkillSlot, rawCost: number): number {
  if (rawCost <= 0) return 0;
  if (slot === 'O_ult') return rawCost;
  if (rawCost >= 200) return 75;
  if (rawCost >= 100) return 40;
  return Math.max(15, Math.round(rawCost * 0.4));
}

export function getActiveFormSkills(
  form: FormSpec,
  subMode: Gear4SubMode
): Record<SkillSlot, SkillSpec> {
  if (form.subModeSkills && form.subModeSkills[subMode]) {
    return form.subModeSkills[subMode]!;
  }
  return form.skills;
}

const SCROLL_SLOTS: ScrollSlot[] = ['W_U', 'S_U', 'S_I'];

/** The moves of a form with the equipped scrolls in place; `ids` tells which scroll replaced which move. */
export function withSkillScrolls(
  base: Record<SkillSlot, SkillSpec>,
  hero: CharacterId,
  formIndex: number,
  equipped?: Partial<Record<ScrollSlot, string>> | null
): { skills: Record<SkillSlot, SkillSpec>; ids: Partial<Record<SkillSlot, string>> } {
  const ids: Partial<Record<SkillSlot, string>> = {};
  let skills = base;
  for (const slot of SCROLL_SLOTS) {
    const scroll = getScrollById(equipped?.[slot]);
    if (!scroll || scroll.fighterId !== hero || formIndex < scroll.minFormTier) continue;
    if (skills === base) skills = { ...base };
    skills[slot] = {
      name: scroll.name,
      damage: scroll.damage,
      range: scroll.range,
      cd: Math.max(3, Math.min(6, scroll.cd)),
      tier: 'normal',
      rageCost: 0,
      type: scroll.type,
      hits: scroll.hits,
      burn: scroll.burn,
      hakiLightning: scroll.hakiLightning,
      guardBreak: scroll.guardBreak,
      aoeRadius: scroll.aoeRadius,
      knockback: scroll.knockback,
    };
    ids[slot] = scroll.id;
  }
  return { skills, ids };
}

export function getWeatherForRound(roundNumber: number): WeatherId {
  const idx = Math.max(0, roundNumber - 1) % 3;
  if (idx === 0) return 'sunset';
  if (idx === 1) return 'storm';
  return 'moonlight';
}

export type ComboMoveId =
  | 'light_1'
  | 'light_2'
  | 'light_3_rush'
  | 'light_4_finisher'
  | 'light_5_flurry'
  | 'light_6_apex'
  | 'light_7_gatling'
  | 'combo_jju_burst'
  | 'combo_jji_pierce'
  | 'combo_jjju_cyclone'
  | 'combo_jjji_storm'
  | 'combo_jlu_meteor'
  | 'combo_wjju_rave'
  | 'combo_sjji_sweep'
  | 'sky_launcher'
  | 'guard_crusher'
  | 'heavy_1'
  | 'heavy_2_smash'
  | 'advancing_breaker'
  | 'rising_counter_sweep'
  | 'haki_charged_unblockable'
  | 'air_light_1'
  | 'air_light_2'
  | 'air_meteor_slam'
  | 'soru_dash_strike'
  | 'guard_counter';

export interface ComboStepSpec {
  id: ComboMoveId;
  label: string;
  baseDamage: number;
  startupSec: number;
  activeSec: number;
  recoverySec: number;
  knockback: number;
  launchY: number;
  guardDamage: number;
  hakiGain: number;
  unblockable?: boolean;
  superArmor?: boolean;
  hitstopKey: 'light' | 'heavy' | 'skill' | 'ultimate';
  range: number;
}

export const COMBO_MOVES: Record<ComboMoveId, ComboStepSpec> = {
  light_1: {
    id: 'light_1',
    label: 'Quick Strike',
    baseDamage: 38,
    startupSec: 0.08,
    activeSec: 0.11,
    recoverySec: 0.18,
    knockback: 3.5,
    launchY: 0,
    guardDamage: 12,
    hakiGain: 6,
    hitstopKey: 'light',
    range: 4.8,
  },
  light_2: {
    id: 'light_2',
    label: 'Follow-Up Blow',
    baseDamage: 46,
    startupSec: 0.09,
    activeSec: 0.12,
    recoverySec: 0.2,
    knockback: 4.5,
    launchY: 0.4,
    guardDamage: 15,
    hakiGain: 6,
    hitstopKey: 'light',
    range: 5.2,
  },
  light_3_rush: {
    id: 'light_3_rush',
    label: 'Rapid Combo Blitz',
    baseDamage: 58,
    startupSec: 0.1,
    activeSec: 0.13,
    recoverySec: 0.22,
    knockback: 6.5,
    launchY: 1.5,
    guardDamage: 20,
    hakiGain: 6,
    hitstopKey: 'light',
    range: 5.8,
  },
  light_4_finisher: {
    id: 'light_4_finisher',
    label: 'Anime Rush Finisher',
    baseDamage: 84,
    startupSec: 0.11,
    activeSec: 0.15,
    recoverySec: 0.28,
    knockback: 18.0,
    launchY: 5.2,
    guardDamage: 30,
    hakiGain: 8,
    hitstopKey: 'heavy',
    range: 6.8,
  },
  light_5_flurry: {
    id: 'light_5_flurry',
    label: '5-Hit Storm Flurry',
    baseDamage: 98,
    startupSec: 0.09,
    activeSec: 0.16,
    recoverySec: 0.25,
    knockback: 10.5,
    launchY: 3.4,
    guardDamage: 36,
    hakiGain: 10,
    hitstopKey: 'heavy',
    range: 7.4,
  },
  light_6_apex: {
    id: 'light_6_apex',
    label: '6-Hit Apex Haki Crusher',
    baseDamage: 146,
    startupSec: 0.11,
    activeSec: 0.18,
    recoverySec: 0.34,
    knockback: 24.0,
    launchY: 8.2,
    guardDamage: 62,
    hakiGain: 16,
    superArmor: true,
    hitstopKey: 'skill',
    range: 8.6,
  },
  light_7_gatling: {
    id: 'light_7_gatling',
    label: '7-Hit Gatling Overdrive',
    baseDamage: 186,
    startupSec: 0.08,
    activeSec: 0.26,
    recoverySec: 0.3,
    knockback: 25.0,
    launchY: 8.8,
    guardDamage: 92,
    hakiGain: 20,
    superArmor: true,
    hitstopKey: 'skill',
    range: 9.4,
  },
  combo_jju_burst: {
    id: 'combo_jju_burst',
    label: 'Blazing Cancel',
    baseDamage: 158,
    startupSec: 0.09,
    activeSec: 0.19,
    recoverySec: 0.28,
    knockback: 16.5,
    launchY: 9.8,
    guardDamage: 54,
    hakiGain: 14,
    superArmor: true,
    hitstopKey: 'skill',
    range: 8.8,
  },
  combo_jji_pierce: {
    id: 'combo_jji_pierce',
    label: 'Swift Haki Pierce',
    baseDamage: 166,
    startupSec: 0.09,
    activeSec: 0.2,
    recoverySec: 0.28,
    knockback: 18.5,
    launchY: 5.4,
    guardDamage: 68,
    hakiGain: 15,
    superArmor: true,
    hitstopKey: 'skill',
    range: 9.2,
  },
  combo_jjju_cyclone: {
    id: 'combo_jjju_cyclone',
    label: 'Rising Dragon Launcher',
    baseDamage: 184,
    startupSec: 0.1,
    activeSec: 0.22,
    recoverySec: 0.3,
    knockback: 14.0,
    launchY: 13.8,
    guardDamage: 74,
    hakiGain: 17,
    superArmor: true,
    hitstopKey: 'skill',
    range: 9.0,
  },
  combo_jjji_storm: {
    id: 'combo_jjji_storm',
    label: 'Conqueror Storm',
    baseDamage: 198,
    startupSec: 0.1,
    activeSec: 0.24,
    recoverySec: 0.32,
    knockback: 22.0,
    launchY: 6.8,
    guardDamage: 88,
    hakiGain: 18,
    superArmor: true,
    hitstopKey: 'skill',
    range: 9.6,
  },
  combo_jlu_meteor: {
    id: 'combo_jlu_meteor',
    label: 'Aerial Meteor Cancel',
    baseDamage: 182,
    startupSec: 0.1,
    activeSec: 0.22,
    recoverySec: 0.3,
    knockback: 19.5,
    launchY: -12.0,
    guardDamage: 72,
    hakiGain: 15,
    superArmor: true,
    hitstopKey: 'skill',
    range: 9.2,
  },
  combo_wjju_rave: {
    id: 'combo_wjju_rave',
    label: 'Sky-Walk Aerial Rave',
    baseDamage: 176,
    startupSec: 0.09,
    activeSec: 0.23,
    recoverySec: 0.29,
    knockback: 15.0,
    launchY: 12.6,
    guardDamage: 64,
    hakiGain: 16,
    superArmor: true,
    hitstopKey: 'skill',
    range: 9.0,
  },
  combo_sjji_sweep: {
    id: 'combo_sjji_sweep',
    label: 'Tectonic Low-Sweep',
    baseDamage: 178,
    startupSec: 0.1,
    activeSec: 0.22,
    recoverySec: 0.3,
    knockback: 17.5,
    launchY: 10.4,
    guardDamage: 84,
    hakiGain: 16,
    superArmor: true,
    hitstopKey: 'skill',
    range: 9.2,
  },
  sky_launcher: {
    id: 'sky_launcher',
    label: 'Sky Launcher',
    baseDamage: 74,
    startupSec: 0.12,
    activeSec: 0.14,
    recoverySec: 0.26,
    knockback: 5.0,
    launchY: 13.5,
    guardDamage: 24,
    hakiGain: 8,
    hitstopKey: 'heavy',
    range: 5.4,
  },
  guard_crusher: {
    id: 'guard_crusher',
    label: 'Guard Crusher',
    baseDamage: 78,
    startupSec: 0.14,
    activeSec: 0.14,
    recoverySec: 0.3,
    knockback: 11.0,
    launchY: 2.0,
    guardDamage: 65,
    hakiGain: 7,
    hitstopKey: 'heavy',
    range: 5.6,
  },
  heavy_1: {
    id: 'heavy_1',
    label: 'Elastic Pistol / Heavy Blow',
    baseDamage: 78,
    startupSec: 0.12,
    activeSec: 0.18,
    recoverySec: 0.3,
    knockback: 11.5,
    launchY: 2.5,
    guardDamage: 32,
    hakiGain: 8,
    superArmor: true,
    hitstopKey: 'heavy',
    range: 8.2,
  },
  heavy_2_smash: {
    id: 'heavy_2_smash',
    label: 'Bazooka / Heavy Smash',
    baseDamage: 108,
    startupSec: 0.14,
    activeSec: 0.2,
    recoverySec: 0.36,
    knockback: 20.0,
    launchY: 5.5,
    guardDamage: 48,
    hakiGain: 10,
    superArmor: true,
    hitstopKey: 'skill',
    range: 8.8,
  },
  advancing_breaker: {
    id: 'advancing_breaker',
    label: 'Advancing Haki Breaker',
    baseDamage: 94,
    startupSec: 0.14,
    activeSec: 0.17,
    recoverySec: 0.3,
    knockback: 16.5,
    launchY: 3.5,
    guardDamage: 72,
    hakiGain: 9,
    superArmor: true,
    hitstopKey: 'heavy',
    range: 7.5,
  },
  rising_counter_sweep: {
    id: 'rising_counter_sweep',
    label: 'Whip Sweep / Rising Launcher',
    baseDamage: 84,
    startupSec: 0.11,
    activeSec: 0.16,
    recoverySec: 0.27,
    knockback: 6.0,
    launchY: 14.2,
    guardDamage: 28,
    hakiGain: 8,
    hitstopKey: 'heavy',
    range: 7.2,
  },
  haki_charged_unblockable: {
    id: 'haki_charged_unblockable',
    label: 'Haki Charged Strike',
    baseDamage: 138,
    startupSec: 0.14,
    activeSec: 0.19,
    recoverySec: 0.36,
    knockback: 23.0,
    launchY: 6.0,
    guardDamage: 100,
    hakiGain: 14,
    unblockable: true,
    superArmor: true,
    hitstopKey: 'skill',
    range: 9.2,
  },
  air_light_1: {
    id: 'air_light_1',
    label: 'Aerial Strike',
    baseDamage: 44,
    startupSec: 0.08,
    activeSec: 0.12,
    recoverySec: 0.18,
    knockback: 4.5,
    launchY: 3.5,
    guardDamage: 14,
    hakiGain: 6,
    hitstopKey: 'light',
    range: 4.4,
  },
  air_light_2: {
    id: 'air_light_2',
    label: 'Aerial Follow-Up',
    baseDamage: 54,
    startupSec: 0.09,
    activeSec: 0.13,
    recoverySec: 0.2,
    knockback: 5.5,
    launchY: 3.0,
    guardDamage: 18,
    hakiGain: 6,
    hitstopKey: 'light',
    range: 4.6,
  },
  air_meteor_slam: {
    id: 'air_meteor_slam',
    label: 'Aerial Meteor Slam',
    baseDamage: 112,
    startupSec: 0.13,
    activeSec: 0.18,
    recoverySec: 0.34,
    knockback: 14.0,
    launchY: -16.0,
    guardDamage: 45,
    hakiGain: 10,
    hitstopKey: 'skill',
    range: 5.6,
  },
  soru_dash_strike: {
    id: 'soru_dash_strike',
    label: 'Soru Dash Strike',
    baseDamage: 82,
    startupSec: 0.08,
    activeSec: 0.15,
    recoverySec: 0.24,
    knockback: 12.5,
    launchY: 3.0,
    guardDamage: 28,
    hakiGain: 8,
    hitstopKey: 'heavy',
    range: 5.8,
  },
  guard_counter: {
    id: 'guard_counter',
    label: 'Haki Counter',
    baseDamage: 86,
    startupSec: 0.07,
    activeSec: 0.15,
    recoverySec: 0.24,
    knockback: 15.0,
    launchY: 4.0,
    guardDamage: 35,
    hakiGain: 10,
    superArmor: true,
    hitstopKey: 'heavy',
    range: 5.2,
  },
};

export function resolveNextComboMove(
  currentChain: ('J' | 'L')[],
  nextInput: 'J' | 'L',
  airborne: boolean,
  fromDash: boolean,
  forwardHeld = false,
  backHeld = false,
  unlockedComboTechs?: readonly string[]
): ComboMoveId {
  if (fromDash && nextInput === 'J') {
    return 'soru_dash_strike';
  }
  const has7 = Boolean(unlockedComboTechs && unlockedComboTechs.includes('combo_7_gatling'));
  const has6 = Boolean(
    unlockedComboTechs && (unlockedComboTechs.includes('combo_6_hit') || has7)
  );
  const has5 = Boolean(
    unlockedComboTechs && (unlockedComboTechs.includes('combo_5_hit') || has6)
  );
  const seq = [...currentChain, nextInput].join('');
  if (airborne) {
    if (seq === 'J') return 'air_light_1';
    if (seq === 'JJ') return 'air_light_2';
    return 'air_meteor_slam';
  }
  if (currentChain.length === 0 && nextInput === 'L') {
    if (forwardHeld) return 'advancing_breaker';
    if (backHeld) return 'rising_counter_sweep';
  }
  switch (seq) {
    case 'J':
      return 'light_1';
    case 'JJ':
      return 'light_2';
    case 'JJJ':
      return 'light_3_rush';
    case 'JJJJ':
      return 'light_4_finisher';
    case 'JJJJJ':
      return has5 ? 'light_5_flurry' : 'light_1';
    case 'JJJJJJ':
      return has6 ? 'light_6_apex' : 'light_1';
    case 'JJJJJJJ':
      return has7 ? 'light_7_gatling' : 'light_1';
    case 'JJL':
    case 'JJJL':
    case 'JJJJL':
      return 'sky_launcher';
    case 'JL':
      return 'heavy_1';
    case 'JLJ':
      return 'guard_crusher';
    case 'L':
      return 'heavy_1';
    case 'LL':
      return 'heavy_2_smash';
    default:
      return nextInput === 'J' ? 'light_1' : 'heavy_1';
  }
}

export function resolveComboCancelSkill(
  currentChain: ('J' | 'L')[],
  skillAction: 'skill1' | 'skill2',
  unlockedComboTechs?: readonly string[],
  forwardHeld = false,
  backHeld = false
): ComboMoveId | null {
  if (!unlockedComboTechs || unlockedComboTechs.length === 0 || currentChain.length < 2) {
    return null;
  }
  const seq = currentChain.join('');
  if (skillAction === 'skill1' && forwardHeld && seq === 'JJ' && unlockedComboTechs.includes('combo_wjju')) {
    return 'combo_wjju_rave';
  }
  if (skillAction === 'skill2' && backHeld && seq === 'JJ' && unlockedComboTechs.includes('combo_sjji')) {
    return 'combo_sjji_sweep';
  }
  if (!forwardHeld && !backHeld) {
    if (skillAction === 'skill1' && seq === 'JJ' && unlockedComboTechs.includes('combo_jju')) {
      return 'combo_jju_burst';
    }
    if (skillAction === 'skill2' && seq === 'JJ' && unlockedComboTechs.includes('combo_jji')) {
      return 'combo_jji_pierce';
    }
    if (skillAction === 'skill1' && seq === 'JJJ' && unlockedComboTechs.includes('combo_jjju')) {
      return 'combo_jjju_cyclone';
    }
    if (skillAction === 'skill2' && seq === 'JJJ' && unlockedComboTechs.includes('combo_jjji')) {
      return 'combo_jjji_storm';
    }
    if (skillAction === 'skill1' && seq === 'JL' && unlockedComboTechs.includes('combo_jlu')) {
      return 'combo_jlu_meteor';
    }
  }
  return null;
}

export interface DamageCalculationInput {
  baseDamage: number;
  attackerForm: FormSpec;
  defenderForm: FormSpec;
  comboCount: number;
  isBlocking: boolean;
  isPerfectGuard: boolean;
  unblockable: boolean;
  guardBreak: boolean;
  defenderStamina: number;
  guardDamage: number;
  attackerAwakened?: boolean;
  defenderAwakened?: boolean;
  disableComboProration?: boolean;
  attackerPowerMult?: number;
  defenderDefensePct?: number;
  critRatePct?: number;
  critDamageMult?: number;
  armorPenetrationPct?: number;
  forceCritRoll?: number;
}

export interface DamageCalculationResult {
  finalDamage: number;
  wasBlocked: boolean;
  wasPerfectParried: boolean;
  causedGuardBreak: boolean;
  staminaDrain: number;
  attackerStunned: boolean;
  defenderHakiGain: number;
  defenderRageGain: number;
  attackerRageGain: number;
  isCrit: boolean;
  critMultiplier: number;
}

export function calculateHitOutcome(
  input: DamageCalculationInput
): DamageCalculationResult {
  const atkAwk = Boolean(input.attackerAwakened);
  const defAwk = Boolean(input.defenderAwakened);

  if (input.isPerfectGuard && !input.unblockable) {
    const defRage = computeRageGain('perfect_guard', defAwk);
    return {
      finalDamage: 0,
      wasBlocked: true,
      wasPerfectParried: true,
      causedGuardBreak: false,
      staminaDrain: 0,
      attackerStunned: true,
      defenderHakiGain: 18,
      defenderRageGain: defRage,
      attackerRageGain: 0,
      isCrit: false,
      critMultiplier: 1,
    };
  }

  // Combo proration: min 45% scaling after long combos (disabled on Gatling micro-hits so 40-hit total matches spec!)
  const comboScale = input.disableComboProration
    ? 1.0
    : Math.max(0.45, 1 - Math.max(0, input.comboCount - 1) * 0.05);
  const penFactor = 1 - Math.min(0.8, Math.max(0, (input.armorPenetrationPct ?? 0) / 100));
  const rawDefenseFactor =
    input.defenderForm.multipliers.armor * 0.45 + Math.max(0, (input.defenderDefensePct ?? 0) / 100) * 0.55;
  const armorMitigation = 1 - Math.min(0.55, rawDefenseFactor * penFactor);
  const awakenBoost = atkAwk ? 1.15 : 1.0; // +15% damage when HP <= 35% ("THỨC TỈNH")
  const powerMult = Math.max(0.5, input.attackerPowerMult ?? 1.0);

  const critChance = Math.max(0, Math.min(85, input.critRatePct ?? 0));
  const critRoll = input.forceCritRoll !== undefined ? input.forceCritRoll : Math.random();
  const canCrit = !input.isBlocking || input.unblockable || input.guardBreak;
  const isCrit = canCrit && critChance > 0 && critRoll * 100 < critChance;
  const critMultiplier = isCrit ? Math.max(1.25, input.critDamageMult ?? 1.65) : 1.0;

  const rawDamage =
    input.baseDamage *
    input.attackerForm.multipliers.damage *
    powerMult *
    awakenBoost *
    comboScale *
    armorMitigation *
    critMultiplier;

  if (input.isBlocking && !input.unblockable) {
    const staminaCost = input.guardBreak ? input.defenderStamina + 10 : input.guardDamage;
    const broke = input.guardBreak || input.defenderStamina <= staminaCost;
    if (broke) {
      return {
        finalDamage: Math.round(rawDamage * 0.65),
        wasBlocked: false,
        wasPerfectParried: false,
        causedGuardBreak: true,
        staminaDrain: input.defenderStamina,
        attackerStunned: false,
        defenderHakiGain: 6,
        defenderRageGain: computeRageGain('hit_taken', defAwk),
        attackerRageGain: computeRageGain('hit_landed', atkAwk),
        isCrit,
        critMultiplier,
      };
    }
    return {
      finalDamage: Math.max(2, Math.round(rawDamage * 0.14)),
      wasBlocked: true,
      wasPerfectParried: false,
      causedGuardBreak: false,
      staminaDrain: staminaCost,
      attackerStunned: false,
      defenderHakiGain: 5,
      defenderRageGain: computeRageGain('guard', defAwk),
      attackerRageGain: Math.round(computeRageGain('hit_landed', atkAwk) * 0.5),
      isCrit: false,
      critMultiplier: 1,
    };
  }

  return {
    finalDamage: Math.max(2, Math.round(rawDamage)),
    wasBlocked: false,
    wasPerfectParried: false,
    causedGuardBreak: false,
    staminaDrain: 0,
    attackerStunned: false,
    defenderHakiGain: 7,
    defenderRageGain: computeRageGain('hit_taken', defAwk),
    attackerRageGain: computeRageGain('hit_landed', atkAwk),
    isCrit,
    critMultiplier,
  };
}

export function canTransformToForm(
  character: CharacterSpec,
  targetTier: number,
  currentTier: number,
  currentHaki: number,
  trainingInfiniteHaki = false,
  maxUnlockedTier?: number
): { allowed: boolean; form: FormSpec | null; reason?: string } {
  if (targetTier < 0 || targetTier >= character.forms.length) {
    return { allowed: false, form: null, reason: 'invalid_tier' };
  }
  const form = character.forms[targetTier];
  if (targetTier === currentTier) {
    return { allowed: false, form, reason: 'already_active' };
  }
  if (targetTier === 0) {
    return { allowed: true, form };
  }
  if (
    !trainingInfiniteHaki &&
    maxUnlockedTier !== undefined &&
    targetTier > maxUnlockedTier
  ) {
    return { allowed: false, form, reason: 'locked_tier' };
  }
  if (!trainingInfiniteHaki && currentHaki < form.hakiCost) {
    return { allowed: false, form, reason: 'insufficient_haki' };
  }
  return { allowed: true, form };
}

export function toggleGear4SubMode(current: Gear4SubMode): Gear4SubMode {
  return current === 'boundman' ? 'snakeman' : 'boundman';
}

export function calculateRingOutPenalty(
  maxHp: number,
  devilFruitWeakness: boolean
): { damage: number; wetDurationSec: number } {
  if (devilFruitWeakness) {
    return {
      damage: Math.round(maxHp * 0.15),
      wetDurationSec: 1.5,
    };
  }
  return {
    damage: Math.round(maxHp * 0.06),
    wetDurationSec: 0.45,
  };
}

export function evaluateHakiClashWinner(
  p1Score: number,
  p2Score: number
): 1 | 2 | 'draw' {
  if (p1Score > p2Score) return 1;
  if (p2Score > p1Score) return 2;
  return 'draw';
}

export const STAGE_ORDER = [
  'onigashima',
  'marineford',
  'enies_lobby',
  'egghead_island',
  'elbaf_yggdrasil',
  'skypiea_shandora',
  'impel_down',
  'whole_cake_mirror',
  'dressrosa',
  'grandline',
  'shibuya_neo',
] as unknown as readonly StageId[];

export const STAGE_LABELS = {
  onigashima: 'Đỉnh Đảo Quỷ Onigashima',
  marineford: 'Quảng Trường Marineford',
  enies_lobby: 'Tháp Tư Pháp Enies Lobby',
  egghead_island: 'Đảo Tương Lai Egghead',
  elbaf_yggdrasil: 'Vương Quốc Chiến Binh Elbaf',
  skypiea_shandora: 'Đảo Trời Skypiea · Shandora',
  impel_down: 'Đại Ngục Impel Down',
  whole_cake_mirror: 'Thế Giới Gương Whole Cake',
  dressrosa: 'Đấu Trường Corrida',
  grandline: 'Đảo Đá Grand Line',
  shibuya_neo: 'Đô Thị Đêm Neo-Tokyo',
} as Record<StageId, string>;

export const STAGE_SUBTITLES = {
  onigashima: 'Đêm trăng tròn · Hộp sọ khổng lồ & Bão Haki',
  marineford: 'Hoàng hôn rực lửa · Đại pháo & Sóng thần đóng băng',
  enies_lobby: 'Cổng Công Lý khổng lồ & Thác vực thẳm vĩnh cửu',
  egghead_island: 'Tầng mây Labophase · Vòm trứng Vegapunk & Hào quang Neon',
  elbaf_yggdrasil: 'Đại thụ Yggdrasil · Cầu vồng Bifröst & Thanh kiếm khổng lồ',
  skypiea_shandora: 'Biển mây trắng · Đậu thần Giant Jack & Chuông Vàng',
  impel_down: 'Địa Ngục Đỏ rực lửa & Xiềng xích Đá Biển ngầm',
  whole_cake_mirror: 'Không gian Gương Brulee · Đấu trường Katakuri vs Luffy',
  dressrosa: 'Nắng vàng · Đấu trường La Mã & Đàn cá chọi',
  grandline: 'Biển xanh nắng gắt · Tàu hải tặc & Thác nước',
  shibuya_neo: 'Chuẩn Jump Force · Biển hiệu Neon & Cổng không gian',
} as Record<StageId, string>;

export function getAwakenReadyState(rage: number, haki: number): AwakenReadyTier {
  if (rage >= 295 || haki >= 98) return 'max';
  if (rage >= 150 || haki >= 50) return 'half';
  return 'none';
}

/**
 * Resolves the target transformation tier when pressing the dedicated [E] Awaken button:
 * - At 100% MAX AWAKENING (rage >= 295 or haki >= 98 or Training infinite): leaps straight to the character's apex form (Gear 5 / King of Hell / Ifrit Jambe / Flame Dragon Torch)!
 * - At >= 50% Ready (rage >= 150 or haki >= 50): steps up to the highest unlocked tier or next tier up.
 */
export function resolveAwakenButtonTier(
  character: CharacterSpec,
  currentTier: number,
  rage: number,
  haki: number,
  trainingInfiniteHaki = false,
  maxUnlockedTier?: number
): { canAwaken: boolean; targetTier: number; isMaxAwakening: boolean } {
  const rawMaxTier = character.forms.length - 1;
  const maxTier =
    !trainingInfiniteHaki && maxUnlockedTier !== undefined
      ? Math.min(rawMaxTier, maxUnlockedTier)
      : rawMaxTier;
  if (maxTier <= 0 || currentTier >= maxTier) {
    return { canAwaken: false, targetTier: currentTier, isMaxAwakening: false };
  }

  const readyState = trainingInfiniteHaki ? 'max' : getAwakenReadyState(rage, haki);
  if (readyState === 'none') {
    return { canAwaken: false, targetTier: currentTier, isMaxAwakening: false };
  }

  if (readyState === 'max') {
    return {
      canAwaken: true,
      targetTier: maxTier,
      isMaxAwakening: true,
    };
  }

  // At >= 50% gauge: advance to the next higher tier (or tier >= 1 from Base, capped before apex unless affordable)
  const effectiveHaki = Math.max(haki, rage / 3);
  let chosen = Math.min(maxTier - 1, currentTier + 1);
  if (chosen <= currentTier) {
    chosen = currentTier + 1;
  }
  // Ensure chosen form is affordable (or fallback to next affordable tier > currentTier)
  while (chosen > currentTier && effectiveHaki < character.forms[chosen].hakiCost && chosen > 1) {
    chosen--;
  }
  if (chosen <= currentTier) {
    return { canAwaken: false, targetTier: currentTier, isMaxAwakening: false };
  }
  return {
    canAwaken: true,
    targetTier: chosen,
    isMaxAwakening: chosen === maxTier,
  };
}

export const TAG_SWITCH_COOLDOWN_SEC = 4.5;
export const PARTNER_ASSIST_COOLDOWN_SEC = 7.0;
export const AREA_CHANGE_COOLDOWN_SEC = 18.0;
export const AREA_CHANGE_CRASH_DAMAGE = 95;

export function getNextStageForAreaChange(current: StageId): StageId {
  const idx = STAGE_ORDER.indexOf(current);
  if (idx === -1) return 'shibuya_neo';
  return STAGE_ORDER[(idx + 1) % STAGE_ORDER.length];
}

export function shouldTriggerAreaChange(opts: {
  distFromCenter: number;
  arenaRadius: number;
  isHeavyFinisherOrUlt: boolean;
  cooldownRemaining: number;
  defenderHpRatio?: number;
  forceLab?: boolean;
}): boolean {
  if (!opts.isHeavyFinisherOrUlt) return false;
  if (opts.cooldownRemaining > 0.01) return false;
  const hpRatio = opts.defenderHpRatio ?? 0.4;
  if (!opts.forceLab && hpRatio > 0.5) return false;
  return opts.distFromCenter >= opts.arenaRadius - 6.0;
}

export const ALL_ROSTER_IDS: readonly CharacterId[] = ALL_FIGHTER_IDS;

export function buildDefaultSquad(
  lead: CharacterId,
  slot: 1 | 2 = 1
): [CharacterId, CharacterId, CharacterId] {
  const preferredOrder: CharacterId[] =
    slot === 1
      ? ['luffy', 'zoro', 'sanji', 'kaido']
      : ['kaido', 'zoro', 'sanji', 'luffy'];
  const rest = [
    ...preferredOrder,
    ...ALL_ROSTER_IDS.filter((id) => !preferredOrder.includes(id)),
  ].filter((id) => id !== lead);
  return [lead, rest[0] ?? 'zoro', rest[1] ?? 'sanji'];
}

export function assignSquadSlot(
  currentSquad: [CharacterId, CharacterId, CharacterId],
  roleIdx: 0 | 1 | 2,
  picked: CharacterId
): [CharacterId, CharacterId, CharacterId] {
  const next: [CharacterId, CharacterId, CharacterId] = [...currentSquad];
  const existingIdx = next.indexOf(picked);
  if (existingIdx !== -1 && existingIdx !== roleIdx) {
    // Swap positions cleanly so all 3 squad members stay distinct!
    next[existingIdx] = next[roleIdx];
  }
  next[roleIdx] = picked;
  return next;
}

export const FORM_HP_BONUS_PCT = [0, 30, 48, 68, 92] as const;

export function getFormHpBonusPct(tier: number): number {
  const idx = Math.max(0, Math.min(FORM_HP_BONUS_PCT.length - 1, Math.floor(tier)));
  return FORM_HP_BONUS_PCT[idx] ?? 0;
}

export const FORM_CURRENT_HP_SURGE_PCT = [0, 30, 38, 48, 60] as const;

export function getFormCurrentHpSurgePct(tier: number): number {
  const clampedIdx = Math.max(
    0,
    Math.min(FORM_CURRENT_HP_SURGE_PCT.length - 1, Math.floor(tier))
  );
  return FORM_CURRENT_HP_SURGE_PCT[clampedIdx] ?? 0;
}

export const ARENA_RADIUS = 22;
export const WIDE_ARENA_SCALE = 1.92; // 42.24m radius -> 3.69x playable area for 2v2 / 3v3 Twin-Stronghold & Boss Raid

let activeArenaRadius = ARENA_RADIUS;

export function getActiveArenaRadius(): number {
  return activeArenaRadius;
}

export function setActiveArenaRadius(radius: number): void {
  activeArenaRadius = Math.max(16, Math.min(200, radius));
}

export function computeArenaScaleForMode(
  teamFormat: '1v1' | '3v3',
  onlineMode?: string | null
): number {
  if (
    teamFormat === '3v3' ||
    onlineMode === 'TREASURE_RUSH_2V2' ||
    onlineMode === 'RANKED_3V3' ||
    onlineMode === 'RANKED_TAG_3V3' ||
    onlineMode === 'COOP_BOSS_RAID'
  ) {
    return WIDE_ARENA_SCALE;
  }
  return 1.0;
}

export function computeSharedHpTransfer(
  outgoingHp: number,
  outgoingTrailHp: number,
  outgoingMaxHp: number,
  incomingMaxHp: number
): { hp: number; trailHp: number } {
  const safeOutMax = Math.max(1, outgoingMaxHp);
  const hpRatio = Math.max(0, Math.min(1, outgoingHp / safeOutMax));
  const trailRatio = Math.max(hpRatio, Math.min(1, outgoingTrailHp / safeOutMax));
  const hp = outgoingHp > 0 ? Math.max(1, Math.round(hpRatio * incomingMaxHp)) : 0;
  const trailHp = Math.max(hp, Math.round(trailRatio * incomingMaxHp));
  return { hp, trailHp };
}

