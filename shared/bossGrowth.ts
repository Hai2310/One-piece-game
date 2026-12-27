/**
 * How the monsters of the 5v5 map grow with the match, and what beating a kraken is worth.
 * Pure numbers: the server applies them, the client only shows them.
 */
import type { BossKind } from './bossMoves.ts';

/** 1: as they first appear, 2: evolved, 3: the last kraken. */
export type BossStage = 1 | 2 | 3;

/** From here on (10:00) the kraken and the dragon come back in their second form. */
export const BOSS_EVOLVE_SEC = 600;
/** From here on (16:00) the dragon is gone for good and the kraken wears its last form. */
export const BOSS_FINAL_SEC = 960;
/** If the kraken is dead at that moment, its last form rises this many seconds later at the latest. */
export const BOSS_FINAL_RISE_SEC = 15;

export const bossStageAt = (kind: BossKind, sec: number): BossStage =>
  sec >= BOSS_FINAL_SEC && kind === 'kraken' ? 3 : sec >= BOSS_EVOLVE_SEC ? 2 : 1;

const TOP_LEVEL = 25;
/** Every monster gains a level per minute of the match. */
export const monsterLevelAt = (sec: number): number => Math.min(TOP_LEVEL, 1 + Math.floor(Math.max(0, sec) / 60));

/** Announced attacks grow with the level on top of the monster's own attack. */
export const moveLevelMult = (level: number): number => 1 + 0.02 * (Math.max(1, level) - 1);
/** The camps start gently, so the first round through the jungle stays safe, and bite harder every minute. */
export const campMoveMult = (level: number): number => 0.55 + 0.055 * (Math.max(1, level) - 1);

interface BossForm {
  /** Times the base value of the camp. */
  hp: number;
  atk: number;
  gold?: number;
  xp?: number;
  vi: string;
  en: string;
}

export const BOSS_FORMS: Record<BossKind, Record<BossStage, BossForm>> = {
  sea_king: {
    1: { hp: 1, atk: 1, vi: 'RỒNG BIỂN', en: 'TIDE DRAGON' },
    2: { hp: 1.32, atk: 1.26, gold: 450, xp: 550, vi: 'LONG VƯƠNG BÃO TỐ', en: 'STORM DRAGON KING' },
    // never reached: the dragon leaves at 16:00
    3: { hp: 1.32, atk: 1.26, gold: 450, xp: 550, vi: 'LONG VƯƠNG BÃO TỐ', en: 'STORM DRAGON KING' },
  },
  kraken: {
    1: { hp: 1, atk: 1, vi: 'KRAKEN', en: 'KRAKEN' },
    2: { hp: 1.7, atk: 1.5, gold: 650, xp: 750, vi: 'KRAKEN CHIẾN THẦN', en: 'WARLORD KRAKEN' },
    3: { hp: 2.75, atk: 2.05, gold: 1000, xp: 1100, vi: 'KRAKEN HẢI HOÀNG', en: 'EMPEROR KRAKEN' },
  },
};

/** "Kraken Hải Hoàng": the name for a sentence or a headline. */
export function bossName(kind: BossKind, stage: BossStage, en: boolean): string {
  const form = BOSS_FORMS[kind][stage];
  return (en ? form.en : form.vi).split(' ').map((w) => w[0] + w.slice(1).toLowerCase()).join(' ');
}

export interface BossBase {
  maxHp: number;
  atk: number;
  goldReward: number;
  xpReward: number;
  firstSpawnSec: number;
}

/** What a river boss is made of at this second of the match. */
export function bossStats(kind: BossKind, base: BossBase, sec: number) {
  const stage = bossStageAt(kind, sec);
  const form = BOSS_FORMS[kind][stage];
  const level = monsterLevelAt(sec);
  const grown = Math.max(0, level - monsterLevelAt(base.firstSpawnSec));
  return {
    stage,
    level,
    maxHp: Math.round((base.maxHp * form.hp * (1 + 0.035 * grown)) / 50) * 50,
    atk: Math.round(base.atk * form.atk * (1 + 0.03 * grown)),
    goldReward: form.gold ?? base.goldReward,
    xpReward: form.xp ?? base.xpReward,
  };
}

/** What every hero of the team carries for a while after the kill. */
export interface KrakenBlessing {
  atk: number;
  armorMult: number;
  armorFlat: number;
  tower: number;
  speedPct: number;
  /** Share of the full HP healed per second out of a fight. */
  heal: number;
}
export const KRAKEN_BLESSING: Record<1 | 2, KrakenBlessing> = {
  1: { atk: 1.25, armorMult: 1.2, armorFlat: 25, tower: 1.25, speedPct: 0, heal: 0.025 },
  // the last kraken
  2: { atk: 1.42, armorMult: 1.4, armorFlat: 60, tower: 1.6, speedPct: 12, heal: 0.045 },
};
/** Seconds the blessing of the last kraken lasts; every minion wave in that time is made of krakens. */
export const EMPEROR_BUFF_SEC = 150;

/** A lane minion that has turned into a kraken. */
export const KRAKEN_LEGION = { hp: 2.7, atk: 2 } as const;
/** The siege kraken that walks at the head of a lane, by the stage of the boss that was beaten. */
export const SIEGE_KRAKEN: Record<BossStage, { hp: number; atk: number; speed: number; range: number }> = {
  1: { hp: 4600, atk: 200, speed: 8.5, range: 3.5 },
  2: { hp: 6800, atk: 245, speed: 8.4, range: 3.6 },
  3: { hp: 10500, atk: 340, speed: 8.2, range: 3.8 },
};
