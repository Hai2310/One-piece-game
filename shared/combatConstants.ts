/**
 * Shared Bounty ELO Ranking & Fair-Play Ranked Combat Constants
 * Ensures Ranked PvP remains 100% skill-based across C -> SSS+ tiers and VIP/F2P players.
 */

import type { MobaSummonerSpellId } from './protocol.ts';
import { REACTIVE_BUSH_CONFIGS, type BushArchetype } from './bushConfig.ts';

export type CanonicalBountyRankTier =
  | 'ROOKIE'
  | 'RISING_STAR'
  | 'SUPERNOVA'
  | 'FIFTH_EMPEROR'
  | 'EMPEROR'
  | 'PIRATE_KING';

export type BountyRankTier = CanonicalBountyRankTier | 'WARLORD' | 'COMMANDER';

export interface BountyTierDefinition {
  id: CanonicalBountyRankTier;
  titleVi: string;
  titleEn: string;
  minBounty: number;
  maxBounty: number | null;
  rangeLabelVi: string;
  rangeLabelEn: string;
  accentHex: string;
}

export const YONKO_MIN_BOUNTY_EXCLUSIVE = 3_000_000_000;
export const YONKO_MIN_BOUNTY_THRESHOLD = 3_000_000_001;
export const PIRATE_KING_MIN_BOUNTY_EXCLUSIVE = 6_000_000_000;
export const PIRATE_KING_MIN_BOUNTY_THRESHOLD = 6_000_000_001;

export const BOUNTY_RANK_TIERS: readonly BountyTierDefinition[] = [
  {
    id: 'ROOKIE',
    titleVi: 'Tân Binh',
    titleEn: 'East Blue Rookie',
    minBounty: 0,
    maxBounty: 50_000_000,
    rangeLabelVi: '≤ 50 Triệu ฿',
    rangeLabelEn: '≤ 50M ฿',
    accentHex: '#94a3b8',
  },
  {
    id: 'RISING_STAR',
    titleVi: 'Tân Tinh',
    titleEn: 'Grand Line Rising Star',
    minBounty: 50_000_001,
    maxBounty: 100_000_000,
    rangeLabelVi: '> 50M – 100M ฿',
    rangeLabelEn: '> 50M – 100M ฿',
    accentHex: '#22d3ee',
  },
  {
    id: 'SUPERNOVA',
    titleVi: 'Siêu Tân Tinh',
    titleEn: 'Worst Generation Supernova',
    minBounty: 100_000_001,
    maxBounty: 999_999_999,
    rangeLabelVi: '> 100M – < 1 Tỷ ฿',
    rangeLabelEn: '> 100M – < 1B ฿',
    accentHex: '#38bdf8',
  },
  {
    id: 'FIFTH_EMPEROR',
    titleVi: 'Ngũ Hoàng',
    titleEn: 'Fifth Emperor of the Sea',
    minBounty: 1_000_000_000,
    maxBounty: 3_000_000_000,
    rangeLabelVi: '1 Tỷ – 3 Tỷ ฿',
    rangeLabelEn: '1B – 3B ฿',
    accentHex: '#f97316',
  },
  {
    id: 'EMPEROR',
    titleVi: 'Tứ Hoàng',
    titleEn: 'Emperor of the Sea',
    minBounty: YONKO_MIN_BOUNTY_THRESHOLD,
    maxBounty: 6_000_000_000,
    rangeLabelVi: '> 3 Tỷ – 6 Tỷ ฿',
    rangeLabelEn: '> 3B – 6B ฿',
    accentHex: '#ef4444',
  },
  {
    id: 'PIRATE_KING',
    titleVi: 'Vua Hải Tặc',
    titleEn: 'Pirate King',
    minBounty: PIRATE_KING_MIN_BOUNTY_THRESHOLD,
    maxBounty: null,
    rangeLabelVi: '> 6 Tỷ ฿',
    rangeLabelEn: '> 6B ฿',
    accentHex: '#fbbf24',
  },
] as const;

export const INITIAL_BOUNTY_ELO = 1_000_000;
export const MIN_BOUNTY_ELO = 1_000_000;

export function isYonkoBountyEligible(bountyElo: number): boolean {
  const safe = Number.isFinite(bountyElo) ? Math.floor(bountyElo) : 0;
  return safe > YONKO_MIN_BOUNTY_EXCLUSIVE;
}

export function isPirateKingBountyEligible(bountyElo: number): boolean {
  const safe = Number.isFinite(bountyElo) ? Math.floor(bountyElo) : 0;
  return safe > PIRATE_KING_MIN_BOUNTY_EXCLUSIVE;
}

export function calculateBountyRankTier(bountyElo: number): CanonicalBountyRankTier {
  const safe = Number.isFinite(bountyElo) ? Math.max(0, Math.floor(bountyElo)) : 0;
  for (let i = BOUNTY_RANK_TIERS.length - 1; i >= 0; i--) {
    if (safe >= BOUNTY_RANK_TIERS[i].minBounty) {
      return BOUNTY_RANK_TIERS[i].id;
    }
  }
  return 'ROOKIE';
}

export function getBountyTierMeta(tier: BountyRankTier | string): BountyTierDefinition {
  if (tier === 'WARLORD') {
    // Legacy alias -> SUPERNOVA (> 100M - < 1B ฿)
    return BOUNTY_RANK_TIERS[2];
  }
  if (tier === 'COMMANDER') {
    // Legacy alias -> FIFTH_EMPEROR (1B - 3B ฿ Ngũ Hoàng)
    return BOUNTY_RANK_TIERS[3];
  }
  return BOUNTY_RANK_TIERS.find((t) => t.id === tier) ?? BOUNTY_RANK_TIERS[0];
}

export interface BountyTierProgressInfo {
  currentTier: BountyTierDefinition;
  nextTier: BountyTierDefinition | null;
  progressPct: number;
  remainingBounty: number;
  tierFloorBounty: number;
  tierCeilingBounty: number;
}

/**
 * Computes exact progress toward the next Bounty Rank Tier for UI progress bars & Wanted Posters.
 */
export function getBountyTierProgress(bountyElo: number): BountyTierProgressInfo {
  const safe = Math.max(0, Math.round(bountyElo));
  let currentIdx = 0;
  for (let i = BOUNTY_RANK_TIERS.length - 1; i >= 0; i--) {
    if (safe >= BOUNTY_RANK_TIERS[i].minBounty) {
      currentIdx = i;
      break;
    }
  }
  const currentTier = BOUNTY_RANK_TIERS[currentIdx];
  const nextTier =
    currentIdx + 1 < BOUNTY_RANK_TIERS.length ? BOUNTY_RANK_TIERS[currentIdx + 1] : null;

  if (!nextTier) {
    return {
      currentTier,
      nextTier: null,
      progressPct: 100,
      remainingBounty: 0,
      tierFloorBounty: currentTier.minBounty,
      tierCeilingBounty: currentTier.minBounty,
    };
  }

  const floor = currentTier.minBounty;
  const ceiling = nextTier.minBounty;
  const span = Math.max(1, ceiling - floor);
  const rawPct = ((safe - floor) / span) * 100;
  const progressPct = Math.max(0, Math.min(100, Math.round(rawPct * 10) / 10));

  return {
    currentTier,
    nextTier,
    progressPct,
    remainingBounty: Math.max(0, ceiling - safe),
    tierFloorBounty: floor,
    tierCeilingBounty: ceiling,
  };
}

/**
 * Formats Berry bounty cleanly for Wanted Posters, HUDs & Leaderboards so every match win visibly ticks up:
 * - Below 10M: exact comma-formatted Berry (`1,000,000 ฿`, `1,350,000 ฿`)
 * - 10M – 999M: 1-decimal million (`12.5 Triệu ฿` / `12.5M ฿`)
 * - 1B+: 2-decimal billion (`1.52 Tỷ ฿` / `1.52B ฿`)
 */
export function formatBountyCompact(bounty: number, lang?: 'vi' | 'en'): string {
  const safe = Math.max(0, Math.round(bounty));
  let resolvedLang: 'vi' | 'en' = lang === 'en' || lang === 'vi' ? lang : 'vi';
  if (!lang) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = window.localStorage.getItem('gld3d_lang_v1');
        if (saved === 'en' || saved === 'vi') {
          resolvedLang = saved;
        }
      }
    } catch {
      // Ignore storage read errors in restricted environments
    }
  }

  if (safe >= 1_000_000_000) {
    const billions = (safe / 1_000_000_000).toFixed(2);
    return resolvedLang === 'en' ? `${billions}B ฿` : `${billions} Tỷ ฿`;
  }
  if (safe >= 10_000_000) {
    const millions = (safe / 1_000_000).toFixed(1).replace(/\.0$/, '');
    return resolvedLang === 'en' ? `${millions}M ฿` : `${millions} Triệu ฿`;
  }
  return `${safe.toLocaleString('en-US')} ฿`;
}

export function formatBountyFullPoster(bounty: number): string {
  return `${Math.max(0, Math.round(bounty)).toLocaleString('en-US')}-`;
}

/**
 * ELO-calibrated Bounty delta after a Ranked PvP match (`+8,000,000` -> `+105,000,000` scaling smoothly by tier
 * for the > 3 Billion Beri Yonko & 5.5B Pirate King progression ladder):
 * - Starts from 1,000,000 ฿ and never drops below the 1,000,000 ฿ East Blue Rookie floor!
 * - Protects Rookies from harsh losses while rewarding upsets, win streaks & optional VIP Bounty boosts.
 */
export function calculateBountyEloDelta(
  playerBounty: number,
  opponentBounty: number,
  didWin: boolean,
  winStreak = 0,
  vipBonusPct = 0
): number {
  const safePlayer = Math.max(MIN_BOUNTY_ELO, Math.round(playerBounty));
  const safeOpponent = Math.max(MIN_BOUNTY_ELO, Math.round(opponentBounty));

  let scale = 60_000_000;
  let kFactor = 18_000_000;
  let minWinGain = 8_000_000;
  let maxBaseWinGain = 22_000_000;
  let streakStep = 1_500_000;
  let maxStreakBonus = 6_000_000;
  let lossFactor = 0.28;

  if (safePlayer >= PIRATE_KING_MIN_BOUNTY_THRESHOLD) {
    // PIRATE_KING (> 6B)
    scale = 1_600_000_000;
    kFactor = 108_000_000;
    minWinGain = 48_000_000;
    maxBaseWinGain = 105_000_000;
    streakStep = 6_500_000;
    maxStreakBonus = 26_000_000;
    lossFactor = 0.72;
  } else if (safePlayer >= YONKO_MIN_BOUNTY_THRESHOLD) {
    // EMPEROR (> 3B - 6B)
    scale = 1_200_000_000;
    kFactor = 92_000_000;
    minWinGain = 42_000_000;
    maxBaseWinGain = 88_000_000;
    streakStep = 5_500_000;
    maxStreakBonus = 22_000_000;
    lossFactor = 0.68;
  } else if (safePlayer >= 1_000_000_000) {
    // FIFTH_EMPEROR (1B - 3B Ngũ Hoàng)
    scale = 850_000_000;
    kFactor = 74_000_000;
    minWinGain = 34_000_000;
    maxBaseWinGain = 70_000_000;
    streakStep = 4_500_000;
    maxStreakBonus = 18_000_000;
    lossFactor = 0.60;
  } else if (safePlayer >= 100_000_001) {
    // SUPERNOVA (> 100M - < 1B Siêu Tân Tinh)
    scale = 450_000_000;
    kFactor = 50_000_000;
    minWinGain = 22_000_000;
    maxBaseWinGain = 50_000_000;
    streakStep = 3_200_000;
    maxStreakBonus = 13_000_000;
    lossFactor = 0.50;
  } else if (safePlayer >= 50_000_001) {
    // RISING_STAR (> 50M - 100M Tân Tinh)
    scale = 180_000_000;
    kFactor = 32_000_000;
    minWinGain = 14_000_000;
    maxBaseWinGain = 34_000_000;
    streakStep = 2_200_000;
    maxStreakBonus = 9_000_000;
    lossFactor = 0.40;
  }

  const expected = 1 / (1 + Math.pow(10, (safeOpponent - safePlayer) / scale));

  if (didWin) {
    const streakBonus =
      winStreak >= 2 ? Math.min(maxStreakBonus, Math.max(0, winStreak) * streakStep) : 0;
    const rawWin = Math.min(
      maxBaseWinGain,
      Math.max(minWinGain, kFactor * (1 - expected) + streakBonus)
    );
    const boosted = rawWin * (1 + Math.max(0, vipBonusPct) / 100);
    return Math.round(boosted / 10_000) * 10_000;
  }

  // Rookie shield: never drop below 1,000,000 Berry!
  const rawLoss = Math.round((kFactor * expected * lossFactor) / 10_000) * 10_000;
  const cappedLoss = Math.min(rawLoss, Math.max(0, safePlayer - MIN_BOUNTY_ELO));
  return cappedLoss > 0 ? -cappedLoss : 0;
}

/**
 * Calibrated Offline / PvE / Boss Raid Bounty progression helper for the > 3 Billion Beri Yonko scale:
 * - Early PvE wins from `1,000,000 ฿` award `+2,200,000` to `+3,200,000` Beri, scaling briskly up to `+28,500,000` Beri at Yonko+ tiers!
 * - Applies combo performance bonus + VIP Bounty boost (`vipBonusPct`) and never penalizes losses.
 */
export function calculateOfflineMatchBountyGain(
  currentBounty: number,
  didWin: boolean,
  maxCombo: number,
  vipBonusPct = 0
): number {
  const safeBounty = Math.max(MIN_BOUNTY_ELO, Math.round(currentBounty));
  const clampedCombo = Math.max(0, Math.min(50, Math.floor(maxCombo)));

  let baseWin = 2_200_000;
  let maxComboBonus = 1_000_000;

  if (safeBounty >= YONKO_MIN_BOUNTY_THRESHOLD) {
    baseWin = 21_000_000;
    maxComboBonus = 7_500_000;
  } else if (safeBounty >= 1_500_000_000) {
    baseWin = 15_500_000;
    maxComboBonus = 5_500_000;
  } else if (safeBounty >= 500_000_000) {
    baseWin = 10_500_000;
    maxComboBonus = 4_000_000;
  } else if (safeBounty >= 100_000_000) {
    baseWin = 6_500_000;
    maxComboBonus = 2_500_000;
  } else if (safeBounty >= 30_000_000) {
    baseWin = 3_800_000;
    maxComboBonus = 1_600_000;
  }

  const comboRatio = clampedCombo / 50;
  if (!didWin) {
    const effortGain =
      (baseWin * 0.2 + maxComboBonus * comboRatio * 0.25) *
      (1 + Math.max(0, vipBonusPct) / 100);
    return Math.max(250_000, Math.round(effortGain / 10_000) * 10_000);
  }

  const rawWin = baseWin + maxComboBonus * comboRatio;
  const boosted = rawWin * (1 + Math.max(0, vipBonusPct) / 100);
  return Math.round(boosted / 10_000) * 10_000;
}

export type CombatPerformanceGrade = 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export interface RankedStatBountyInput {
  didWin: boolean;
  damageDealt: number;
  maxCombo: number;
  durationSec?: number;
  isMvp?: boolean;
  winStreak?: number;
  mode?: string;
  playerBounty?: number;
  opponentBounty?: number;
  vipBountyBoostPct?: number;
}

export interface RankedStatBountyResult {
  /** Transparent Combat Performance Score (0..100 pts) */
  performanceScore: number;
  /** Combat Performance Grade ('C' | 'B' | 'A' | 'S' | 'SS' | 'SSS') */
  performanceGrade: CombatPerformanceGrade;
  /** Damage Index (0..38 pts) */
  damageIndexPts: number;
  /** Combo Index (0..26 pts) */
  comboIndexPts: number;
  /** Outcome & Tempo Index (0..24 pts) */
  outcomeTempoIndexPts: number;
  /** Streak & Giant-Slayer Index (0..12 pts) */
  streakRivalIndexPts: number;
  /** Stat-scaled Beri from Damage Dealt (+600,000 -> +26,000,000+ ฿) */
  damageBounty: number;
  /** Stat-scaled Beri from Max Hit Combo (+300,000 -> +18,000,000+ ฿) */
  comboBounty: number;
  /** Stat-scaled Beri from Victory/Valiant Effort, Fast Finish Tempo & MVP (+900,000 -> +24,000,000+ ฿) */
  dominanceBounty: number;
  /** Stat-scaled Beri from Win Streak & Higher-Bounty Giant-Slayer (0 -> +16,000,000+ ฿) */
  streakBounty: number;
  /** Subtotal positive Beri before VIP multiplier */
  subtotalStatBounty: number;
  /** Bonus Beri from VIP Bounty boost % */
  vipBonusBounty: number;
  /** Total POSITIVE Beri gained from match performance (ALWAYS > 0, ~2.2M ฿ -> +85M+ ฿) */
  totalBountyGain: number;
}

function roundBeri10k(value: number): number {
  return Math.max(0, Math.round(value / 10_000) * 10_000);
}

/**
 * Ranked Match Performance Stat-Based `+Beri` Engine:
 * - Every completed Ranked / Online / Arena match ALWAYS awards POSITIVE `+Beri` (`totalBountyGain > 0`)!
 * - Computes a transparent 0..100 Combat Performance Score & Grade ('C' -> 'SSS') across 4 indices:
 *   1) Damage Index (0..38 pts): smooth curve over `damageDealt` (0 -> 3,200+ DMG) -> `+600,000` to `+26,500,000 ฿`
 *   2) Combo Index (0..26 pts): smooth curve over `maxCombo` (0 -> 35+ hits) -> `+300,000` to `+18,500,000 ฿`
 *   3) Outcome & Tempo Index (0..24 pts): victory (+16) vs valiant defeat (+4), fast finish (15s..110s -> up to +8), MVP (+4) -> `+900,000` to `+24,500,000 ฿`
 *   4) Streak & Giant-Slayer Index (0..12 pts): win streak (up to +8) + higher-bounty rival (up to +4) -> `0` to `+16,500,000 ฿`
 */
export function calculateRankedStatBountyReward(
  input: RankedStatBountyInput
): RankedStatBountyResult {
  const safeDamage = Number.isFinite(input.damageDealt)
    ? Math.max(0, input.damageDealt)
    : 0;
  const safeCombo = Number.isFinite(input.maxCombo)
    ? Math.max(0, Math.floor(input.maxCombo))
    : 0;
  const rawDuration =
    typeof input.durationSec === 'number' &&
    Number.isFinite(input.durationSec) &&
    input.durationSec > 0
      ? input.durationSec
      : 62;
  const clampedDuration = Math.max(15, Math.min(180, rawDuration));
  const isMvp = Boolean(input.isMvp);
  const didWin = Boolean(input.didWin);
  const safeStreak = didWin && Number.isFinite(input.winStreak)
    ? Math.max(0, Math.floor(input.winStreak as number))
    : 0;
  const playerBounty = Number.isFinite(input.playerBounty)
    ? Math.max(MIN_BOUNTY_ELO, Math.round(input.playerBounty as number))
    : MIN_BOUNTY_ELO;
  const opponentBounty = Number.isFinite(input.opponentBounty)
    ? Math.max(MIN_BOUNTY_ELO, Math.round(input.opponentBounty as number))
    : playerBounty;
  const vipBoostPct = Number.isFinite(input.vipBountyBoostPct)
    ? Math.max(0, input.vipBountyBoostPct as number)
    : 0;

  // 1) Damage Index (0..38 pts) -> +600,000 to +26,500,000 ฿ (strictly monotonic with gentle tail above 3,200 DMG)
  const baseDmgNorm = Math.min(1, safeDamage / 3_200);
  const tailDmgNorm =
    safeDamage > 3_200
      ? Math.min(1, (safeDamage - 3_200) / (safeDamage - 3_200 + 2_400))
      : 0;
  const dmgCurve = Math.min(1, Math.pow(baseDmgNorm, 0.92) * 0.94 + tailDmgNorm * 0.06);
  const damageIndexPts = Math.min(38, Math.max(0, Math.round(dmgCurve * 38)));
  const damageBounty = Math.max(
    600_000,
    roundBeri10k(600_000 + dmgCurve * (26_500_000 - 600_000))
  );

  // 2) Combo Index (0..26 pts) -> +300,000 to +18,500,000 ฿ (strictly monotonic with gentle tail above 35 hits)
  const baseComboNorm = Math.min(1, safeCombo / 35);
  const tailComboNorm =
    safeCombo > 35 ? Math.min(1, (safeCombo - 35) / (safeCombo - 35 + 25)) : 0;
  const comboCurve = Math.min(
    1,
    Math.pow(baseComboNorm, 0.92) * 0.94 + tailComboNorm * 0.06
  );
  const comboIndexPts = Math.min(26, Math.max(0, Math.round(comboCurve * 26)));
  const comboBounty = Math.max(
    300_000,
    roundBeri10k(300_000 + comboCurve * (18_500_000 - 300_000))
  );

  // 3) Outcome & Tempo Index (0..24 pts) -> +900,000 on defeat up to +24,500,000 ฿ on dominant MVP win
  const tempoRatio =
    clampedDuration <= 110
      ? Math.max(0, Math.min(1, (110 - clampedDuration) / (110 - 15)))
      : 0;
  const rawOutcomePts = didWin
    ? 16 + tempoRatio * 8 + (isMvp ? 4 : 0)
    : 4 + tempoRatio * 2 + (isMvp ? 4 : 0);
  const outcomeTempoIndexPts = Math.min(24, Math.max(0, Math.round(rawOutcomePts)));

  // Team / multi-lane modes carry slightly higher tactical weight (up to +4%)
  const modeBonusScale =
    input.mode === 'RANKED_3V3' || input.mode === 'RANKED_TAG_3V3'
      ? 1.04
      : input.mode === 'TREASURE_RUSH_2V2' || input.mode === 'RANKED_1V1_TEAM_RELAY'
        ? 1.02
        : 1.0;

  const rawDominanceBounty = didWin
    ? (12_500_000 + tempoRatio * 7_500_000 + (isMvp ? 4_500_000 : 0)) * modeBonusScale
    : 900_000 +
      Math.min(1, (safeDamage / 2_400) * 0.6 + tempoRatio * 0.4) * 1_600_000 +
      (isMvp ? 2_200_000 : 0);
  const dominanceBounty = Math.max(900_000, roundBeri10k(rawDominanceBounty));

  // 4) Streak & Giant-Slayer Index (0..12 pts) -> 0 to +16,500,000 ฿
  const streakRatio =
    safeStreak <= 0
      ? 0
      : safeStreak === 1
        ? 0.15
        : Math.min(1, 0.25 + ((safeStreak - 1) / 4) * 0.75);
  const streakPts = streakRatio * 8;

  const bountyAdvantage = Math.max(0, opponentBounty - playerBounty);
  const rivalRatio =
    bountyAdvantage > 0
      ? Math.min(1, bountyAdvantage / Math.max(50_000_000, playerBounty * 0.45))
      : 0;
  const rivalPts = rivalRatio * (didWin ? 4 : 2);
  const streakRivalIndexPts = Math.min(12, Math.max(0, Math.round(streakPts + rivalPts)));

  const streakPortion =
    safeStreak >= 2
      ? Math.min(11_000_000, 2_200_000 + (safeStreak - 2) * 2_933_333)
      : didWin && safeStreak === 1
        ? 900_000
        : 0;
  const rivalPortion =
    rivalRatio > 0
      ? didWin
        ? 1_500_000 + rivalRatio * 4_000_000
        : 300_000 + rivalRatio * 1_100_000
      : 0;
  const streakBounty = Math.min(16_500_000, roundBeri10k(streakPortion + rivalPortion));

  const performanceScore = Math.min(
    100,
    Math.max(
      0,
      damageIndexPts + comboIndexPts + outcomeTempoIndexPts + streakRivalIndexPts
    )
  );

  let performanceGrade: CombatPerformanceGrade = 'C';
  if (performanceScore >= 88) {
    performanceGrade = 'SSS';
  } else if (performanceScore >= 75) {
    performanceGrade = 'SS';
  } else if (performanceScore >= 60) {
    performanceGrade = 'S';
  } else if (performanceScore >= 44) {
    performanceGrade = 'A';
  } else if (performanceScore >= 26) {
    performanceGrade = 'B';
  }

  const subtotalStatBounty =
    damageBounty + comboBounty + dominanceBounty + streakBounty;
  const vipBonusBounty =
    vipBoostPct > 0 ? roundBeri10k(subtotalStatBounty * (vipBoostPct / 100)) : 0;
  const totalBountyGain = Math.max(1_800_000, subtotalStatBounty + vipBonusBounty);

  return {
    performanceScore,
    performanceGrade,
    damageIndexPts,
    comboIndexPts,
    outcomeTempoIndexPts,
    streakRivalIndexPts,
    damageBounty,
    comboBounty,
    dominanceBounty,
    streakBounty,
    subtotalStatBounty,
    vipBonusBounty,
    totalBountyGain,
  };
}

/**
 * Ranked PvP Normalization & Tactical Match Duration Rules:
 * Regardless of whether a fighter is Tier `C` (Namira/Leo) or Tier `SSS+` (Shanks/Roger),
 * Ranked PvP clamps base HP to 2,650 (3,200 in 2v2/3v3 team modes) and caps transformation damage/armor multipliers so skill wins!
 */
export const MATCH_ROUND_DURATION_BY_MODE = {
  STANDARD_1V1: 180,
  RANKED_1V1: 0,
  RANKED_1V1_TEAM_RELAY: 0,
  TREASURE_RUSH_2V2: 360,
  RANKED_3V3: 0,
} as const;

export const RANKED_FAIR_PLAY_CAPS = {
  normalizedBaseHp: 2_650,
  teamModeNormalizedBaseHp: 3_200,
  maxDamageMultiplier: 1.24,
  maxArmorMultiplier: 1.18,
  botBackfillSeconds: 8,
  draftDurationSeconds: 60,
  ragequitForfeitSeconds: 15,
  treasureRushDurationSeconds: 360,
  treasureCaptureHoldSeconds: 3.5,
  treasureTripleDominationWinSeconds: 25,
  strongholdMaxHp: 10_000,
  tacticalScoreToWin: 200,
} as const;

export interface MobaTowerSpec {
  id: string;
  team: 1 | 2;
  lane: 'top' | 'mid' | 'bot' | 'nexus';
  tier:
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
  x: number;
  z: number;
  maxHp: number;
  armorPct: number;
  range: number;
  baseDamage: number;
  teamGoldReward: number;
}

export interface MobaMonsterCampSpec {
  id: string;
  kind:
    | 'red_buff'
    | 'blue_buff'
    | 'wolves'
    | 'giant_crab'
    | 'baboon_swordsman'
    | 'sea_ostrich'
    | 'sea_king'
    | 'kraken';
  teamSide: 0 | 1 | 2;
  x: number;
  z: number;
  maxHp: number;
  atk: number;
  firstSpawnSec: number;
  respawnSec: number;
  goldReward: number;
  xpReward: number;
  nameVi: string;
  nameEn: string;
}

export interface MobaBushSpec {
  id: string;
  x: number;
  z: number;
  radius: number;
  archetype?: BushArchetype;
  baseY?: number;
  maxY?: number;
}

export interface MobaWallSpec {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly halfW: number;
  readonly halfD: number;
  /** Three.js right-handed rotation.y in radians. */
  readonly rotY: number;
  /** Visual rock/parapet height in meters. */
  readonly height: number;
  /** Hero altitude above ground (position.y) required to vault cleanly over the wall. */
  readonly jumpClearY: number;
}

export type MobaMapThemeId =
  | 'grandline_classic'
  | 'wano_onigashima'
  | 'marineford_bay'
  | 'dressrosa_colosseum'
  | 'egghead_future'
  | 'elbaf_yggdrasil';

export interface MobaMapThemeSpec {
  id: MobaMapThemeId;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  subtitleEn: string;
  accentHex: string;
  badgeVi: string;
  badgeEn: string;
  previewGradient: string;
  /** Illustrated top-down 3-lane MOBA map card thumbnail */
  previewImage: string;
  /** Widescreen anime hero banner shown above the map picker */
  bannerImage: string;
}

export const MOBA_MAP_THEMES: readonly MobaMapThemeSpec[] = [
  {
    id: 'grandline_classic',
    nameVi: 'Grand Line Rift · Đảo Tân Thế Giới',
    nameEn: 'Grand Line Rift · New World',
    subtitleVi: '3 đường cổ điển · Sông biển sâu, Hải Vương, Kraken Surume & 20 trụ',
    subtitleEn: 'Classic 3-lane rift · Deep ocean river, Sea King, Kraken & 20 towers',
    accentHex: '#38bdf8',
    badgeVi: 'CỔ ĐIỂN',
    badgeEn: 'CLASSIC',
    previewGradient: 'linear-gradient(135deg, #0c4a6e 0%, #0369a1 45%, #166534 100%)',
    previewImage: '/assets/maps/map_grandline_rift.jpg',
    bannerImage: '/assets/maps/map_grandline_rift.jpg',
  },
  {
    id: 'wano_onigashima',
    nameVi: 'Wano Kuni · Đảo Quỷ Onigashima',
    nameEn: 'Wano Kuni · Onigashima Rift',
    subtitleVi: 'Pháo đài đầu lâu rực lửa · Sông dung nham, Poneglyph & rừng anh đào',
    subtitleEn: 'Blazing skull fortress · Molten river, Poneglyph & sakura jungle',
    accentHex: '#f97316',
    badgeVi: 'TỨ HOÀNG',
    badgeEn: 'EMPEROR',
    previewGradient: 'linear-gradient(135deg, #450a0a 0%, #c2410c 50%, #7c2d12 100%)',
    previewImage: '/assets/maps/map_moba_wano_onigashima.jpg',
    bannerImage: '/assets/maps/map_onigashima.jpg',
  },
  {
    id: 'marineford_bay',
    nameVi: 'Marineford · Vịnh Băng Hải Quân',
    nameEn: 'Marineford · Glacier Bay',
    subtitleVi: 'Pháo đài Công Lý đóng băng · Sóng thần băng, Moby Dick & chiến hạm',
    subtitleEn: 'Frozen Justice fortress · Glacier tsunami waves & Summit War bay',
    accentHex: '#60a5fa',
    badgeVi: 'ĐẠI CHIẾN',
    badgeEn: 'SUMMIT WAR',
    previewGradient: 'linear-gradient(135deg, #0f172a 0%, #1d4ed8 50%, #38bdf8 100%)',
    previewImage: '/assets/maps/map_moba_marineford_bay.jpg',
    bannerImage: '/assets/maps/map_marineford.jpg',
  },
  {
    id: 'dressrosa_colosseum',
    nameVi: 'Dressrosa · Đấu Trường Hoa Hướng Dương',
    nameEn: 'Dressrosa · Sunflower Rift',
    subtitleVi: 'Đấu trường Corrida giữa sông · Đồi hoa hướng dương vàng rực nắng',
    subtitleEn: 'Corrida Colosseum center · Sunlit canals & golden sunflower jungle',
    accentHex: '#facc15',
    badgeVi: 'ĐẤU TRƯỜNG',
    badgeEn: 'COLOSSEUM',
    previewGradient: 'linear-gradient(135deg, #713f12 0%, #ca8a04 50%, #be185d 100%)',
    previewImage: '/assets/maps/map_moba_dressrosa_colosseum.jpg',
    bannerImage: '/assets/maps/map_dressrosa.jpg',
  },
  {
    id: 'egghead_future',
    nameVi: 'Egghead · Đảo Tương Lai Vegapunk',
    nameEn: 'Egghead · Vegapunk Future Rift',
    subtitleVi: 'Mái vòm Punk Records · Sông năng lượng lượng tử, cổng neon & 20 trụ',
    subtitleEn: 'Punk Records dome · Quantum energy river, neon cyber gates & 20 towers',
    accentHex: '#22d3ee',
    badgeVi: 'TƯƠNG LAI',
    badgeEn: 'FUTURE',
    previewGradient: 'linear-gradient(135deg, #082f49 0%, #0e7490 50%, #7c3aed 100%)',
    previewImage: '/assets/maps/map_egghead_island.jpg',
    bannerImage: '/assets/maps/map_egghead_island.jpg',
  },
  {
    id: 'elbaf_yggdrasil',
    nameVi: 'Elbaf · Thần Thụ Yggdrasil',
    nameEn: 'Elbaf · Yggdrasil Realm',
    subtitleVi: 'Tán cây thần khổng lồ · Bia cổ ngữ Bắc Âu, cực quang & tàu Naglfar',
    subtitleEn: 'Colossal World Tree canopy · Nordic rune monoliths, aurora & Naglfar',
    accentHex: '#4ade80',
    badgeVi: 'KHỔNG LỒ',
    badgeEn: 'GIANT REALM',
    previewGradient: 'linear-gradient(135deg, #052e16 0%, #15803d 50%, #ca8a04 100%)',
    previewImage: '/assets/maps/map_elbaf_yggdrasil.jpg',
    bannerImage: '/assets/maps/map_elbaf_yggdrasil.jpg',
  },
];

export interface MobaItemSpec {
  id: string;
  nameVi: string;
  nameEn: string;
  cost: number;
  category: 'ATK' | 'DEF' | 'BOOTS' | 'HAKI' | 'CRIT' | 'SPECIAL' | 'JUNGLE';
  stats: {
    atk?: number;
    hp?: number;
    armor?: number;
    speedPct?: number;
    cdrPct?: number;
    lifestealPct?: number;
    critPct?: number;
    armorPenPct?: number;
    antiHealPct?: number;
    thornsPct?: number;
    attackSpeedPct?: number;
    revivePassive?: boolean;
    lifelineShield?: boolean;
    deathImmunityPassive?: boolean;
    /** Skill (Q/E/R) damage amplification: the game's "magic power". */
    skillPowerPct?: number;
    /** Extra damage dealt to jungle monsters. */
    monsterDmgPct?: number;
    /** Extra gold from jungle monster kills. */
    jungleGoldPct?: number;
    /** Control effects last this much shorter (adds to what armor gives, 50% in all). */
    tenacityPct?: number;
    /** Burns enemy heroes and minions within 5 m each second: this much + 0.6% of the wearer's max HP. */
    burnAura?: number;
    /** Holding an enemy hero shields the wearer and allies within 9 m, % of the wearer's max HP (12s). */
    rallyShieldPct?: number;
    /** Heroes who strike the wearer from within 7 m are slowed by this much for 0.9s. */
    chillPct?: number;
    /** Heals this much of max HP each second after 5s without a hero fight. */
    regenPct?: number;
  };
  descVi: string;
  descEn: string;
  accentHex: string;
}

export interface MobaSummonerSpellSpec {
  id: MobaSummonerSpellId;
  nameVi: string;
  nameEn: string;
  cooldownSec: number;
  accentHex: string;
  descVi: string;
  descEn: string;
}

/** Reach of the support spells in metres. */
export const MOBA_FLASH_RANGE = 9.5;
export const MOBA_EXECUTE_RANGE = 8;
export const MOBA_SMITE_RANGE = 9;

export const MOBA_SUMMONER_SPELLS: readonly MobaSummonerSpellSpec[] = [
  {
    id: 'flash',
    nameVi: 'Tốc Biến',
    nameEn: 'Flash',
    cooldownSec: 60,
    accentHex: '#facc15',
    descVi: 'Dịch chuyển tức thời 9.5m. Giữ F để chọn hướng bằng chuột, thả ra là bay',
    descEn: 'Blink 9.5m. Hold F to pick the direction with the mouse, let go to blink',
  },
  {
    id: 'heal',
    nameVi: 'Cấp Cứu',
    nameEn: 'Heal',
    cooldownSec: 45,
    accentHex: '#22c55e',
    descVi: 'Hồi 28% HP + 25% Tốc chạy 2.5s cho bản thân & đồng minh 8.5m',
    descEn: 'Restore 28% HP + 25% Move Speed for 2.5s to self & allies within 8.5m',
  },
  {
    id: 'sprint',
    nameVi: 'Tốc Hành',
    nameEn: 'Sprint',
    cooldownSec: 40,
    accentHex: '#38bdf8',
    descVi: '+48% Tốc chạy & miễn làm chậm trong 6s',
    descEn: '+48% Move Speed & slow immunity for 6s',
  },
  {
    id: 'execute',
    nameVi: 'Bộc Phá',
    nameEn: 'Execute',
    cooldownSec: 45,
    accentHex: '#ef4444',
    descVi: 'Sát thương chuẩn 180 + 18% máu đã mất lên tướng địch trong 8m. Giữ F để chọn mục tiêu bằng chuột',
    descEn: '180 + 18% missing HP true damage to an enemy hero within 8m. Hold F to pick the target with the mouse',
  },
  {
    id: 'barrier',
    nameVi: 'Bọc Khiên',
    nameEn: 'Barrier',
    cooldownSec: 45,
    accentHex: '#22d3ee',
    descVi: 'Tạo khiên +32% Max HP trong 3.5s',
    descEn: 'Grant a +32% Max HP shield for 3.5s',
  },
  {
    id: 'smite',
    nameVi: 'Trừng Trị',
    nameEn: 'Smite',
    cooldownSec: 25,
    accentHex: '#f59e0b',
    descVi: 'Gây 700 + 55×Cấp sát thương chuẩn lên quái/lính, choáng quái 1s & hồi 10% Max HP. Cấp 4: hóa Tê Liệt — choáng quái 1,5s, hoặc gây 70 + 14×Cấp sát thương chuẩn lên tướng địch, làm chậm 40% 2s và đốt cháy 3s. Giữ F để chọn mục tiêu bằng chuột',
    descEn: 'Deal 700 + 55×Level true damage to a monster/minion, stun the monster 1s & heal 10% Max HP. Level 4: becomes Paralysis — stuns monsters 1.5s, or hits an enemy hero for 70 + 14×Level true damage, slows 40% for 2s and burns for 3s. Hold F to pick the target with the mouse',
  },
] as const;

/** Hero level at which Smite (Trừng Trị) evolves into Paralysis (Tê Liệt). */
export const MOBA_PARALYSIS_LEVEL = 4;

export const MOBA_SUMMONER_SPELL_MAP: Record<MobaSummonerSpellId, MobaSummonerSpellSpec> =
  Object.fromEntries(MOBA_SUMMONER_SPELLS.map((s) => [s.id, s])) as Record<
    MobaSummonerSpellId,
    MobaSummonerSpellSpec
  >;

/** Three towers in every lane (outer, inner, base) and the main building: ten per team, twenty on the map. */
const BLUE_TOWER_COORDS: readonly Omit<MobaTowerSpec, 'team' | 'armorPct' | 'maxHp' | 'range' | 'baseDamage' | 'teamGoldReward'>[] = [
  { id: 't1_outer_top', lane: 'top', tier: 'outer_top', x: -104, z: -34 },
  { id: 't1_inner_top', lane: 'top', tier: 'inner_top', x: -104, z: 16 },
  { id: 't1_base_top', lane: 'top', tier: 'base_top', x: -104, z: 66 },
  { id: 't1_outer_mid', lane: 'mid', tier: 'outer_mid', x: -34, z: 34 },
  { id: 't1_inner_mid', lane: 'mid', tier: 'inner_mid', x: -52, z: 52 },
  { id: 't1_base_mid', lane: 'mid', tier: 'base_mid', x: -70, z: 70 },
  { id: 't1_outer_bot', lane: 'bot', tier: 'outer_bot', x: 34, z: 104 },
  { id: 't1_inner_bot', lane: 'bot', tier: 'inner_bot', x: -16, z: 104 },
  { id: 't1_base_bot', lane: 'bot', tier: 'base_bot', x: -66, z: 104 },
  { id: 't1_nexus', lane: 'nexus', tier: 'nexus', x: -90, z: 90 },
];

export type MobaTowerClass = 'outer' | 'inner' | 'base' | 'nexus';

/** Which of the four kinds a tower is: every lane has an outer, an inner and a base tower, the team one main building. */
export function towerClassOf(tier: string): MobaTowerClass {
  return tier === 'nexus' ? 'nexus' : tier.startsWith('outer_') ? 'outer' : tier.startsWith('base_') ? 'base' : 'inner';
}

const TOWER_STRENGTH: Record<MobaTowerClass, Pick<MobaTowerSpec, 'maxHp' | 'armorPct' | 'range' | 'baseDamage' | 'teamGoldReward'>> = {
  outer: { maxHp: 5_200, armorPct: 0.18, range: 18, baseDamage: 320, teamGoldReward: 260 },
  inner: { maxHp: 6_400, armorPct: 0.22, range: 19, baseDamage: 410, teamGoldReward: 300 },
  base: { maxHp: 8_400, armorPct: 0.28, range: 20, baseDamage: 500, teamGoldReward: 340 },
  nexus: { maxHp: 16_000, armorPct: 0.40, range: 23, baseDamage: 780, teamGoldReward: 0 },
};

export const MOBA_TOWER_SPECS: readonly MobaTowerSpec[] = [
  ...BLUE_TOWER_COORDS.map((t): MobaTowerSpec => ({ ...t, team: 1, ...TOWER_STRENGTH[towerClassOf(t.tier)] })),
  ...BLUE_TOWER_COORDS.map((t): MobaTowerSpec => ({
    ...t,
    id: t.id.replace('t1_', 't2_'),
    x: -t.x,
    z: -t.z,
    team: 2,
    ...TOWER_STRENGTH[towerClassOf(t.tier)],
  })),
];

export const MOBA_BUSH_SPECS: readonly MobaBushSpec[] = REACTIVE_BUSH_CONFIGS.map((b) => ({
  id: b.id,
  x: b.x,
  z: b.z,
  radius: b.radius,
  archetype: b.archetype,
  baseY: b.baseY,
  maxY: b.maxY,
}));

export const MOBA_WALL_SPECS: readonly MobaWallSpec[] = [
  // Kraken / Sea King long pit C-arc barrier walls
  { id: 'wall_kraken_nw', x: -65, z: -65, halfW: 8.5, halfD: 1.25, rotY: Math.PI / 4, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_seaking_se', x: 65, z: 65, halfW: 8.5, halfD: 1.25, rotY: Math.PI / 4, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_kraken_w', x: -75, z: -45, halfW: 7.0, halfD: 1.2, rotY: 1.32, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_seaking_e', x: 75, z: 45, halfW: 7.0, halfD: 1.2, rotY: 1.32, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_kraken_n', x: -45, z: -75, halfW: 7.0, halfD: 1.2, rotY: 0.25, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_seaking_s', x: 45, z: 75, halfW: 7.0, halfD: 1.2, rotY: 0.25, height: 2.35, jumpClearY: 1.05 },
  // Mid-lane river canyon ridge walls
  { id: 'wall_mid_flank_blue_n', x: -42, z: -2, halfW: 8.2, halfD: 1.25, rotY: 0.78, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_mid_flank_red_s', x: 42, z: 2, halfW: 8.2, halfD: 1.25, rotY: 0.78, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_mid_flank_blue_s', x: 2, z: 42, halfW: 8.2, halfD: 1.25, rotY: 0.78, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_mid_flank_red_n', x: -2, z: -42, halfW: 8.2, halfD: 1.25, rotY: 0.78, height: 2.35, jumpClearY: 1.05 },
  // Long outer jungle ridge walls (23m spans!)
  { id: 'wall_top_ridge_blue', x: -89, z: 14, halfW: 11.5, halfD: 1.3, rotY: Math.PI / 2, height: 2.4, jumpClearY: 1.05 },
  { id: 'wall_bot_ridge_red', x: 89, z: -14, halfW: 11.5, halfD: 1.3, rotY: Math.PI / 2, height: 2.4, jumpClearY: 1.05 },
  { id: 'wall_bot_ridge_blue', x: -14, z: 89, halfW: 11.5, halfD: 1.3, rotY: 0, height: 2.4, jumpClearY: 1.05 },
  { id: 'wall_top_ridge_red', x: 14, z: -89, halfW: 11.5, halfD: 1.3, rotY: 0, height: 2.4, jumpClearY: 1.05 },
  // Inner jungle lane-divider ridges (17m spans)
  { id: 'wall_jungle_top_blue', x: -89, z: 48, halfW: 8.5, halfD: 1.25, rotY: Math.PI / 2, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_jungle_bot_red', x: 89, z: -48, halfW: 8.5, halfD: 1.25, rotY: Math.PI / 2, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_jungle_bot_blue', x: -48, z: 89, halfW: 8.5, halfD: 1.25, rotY: 0, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_jungle_top_red', x: 48, z: -89, halfW: 8.5, halfD: 1.25, rotY: 0, height: 2.35, jumpClearY: 1.05 },
  // Buff-quadrant long diagonal dividers
  { id: 'wall_buff_div_blue', x: -30, z: 68, halfW: 7.5, halfD: 1.2, rotY: 0.62, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_buff_div_red', x: 30, z: -68, halfW: 7.5, halfD: 1.2, rotY: 0.62, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_buff_div_west_b', x: -68, z: 30, halfW: 7.4, halfD: 1.2, rotY: Math.PI / 2 - 0.62, height: 2.35, jumpClearY: 1.05 },
  { id: 'wall_buff_div_east_r', x: 68, z: -30, halfW: 7.4, halfD: 1.2, rotY: Math.PI / 2 - 0.62, height: 2.35, jumpClearY: 1.05 },
  // River gate corridor walls
  { id: 'wall_river_gate_nw', x: -68, z: -20, halfW: 7.2, halfD: 1.2, rotY: 0.48, height: 2.3, jumpClearY: 1.05 },
  { id: 'wall_river_gate_se', x: 68, z: 20, halfW: 7.2, halfD: 1.2, rotY: 0.48, height: 2.3, jumpClearY: 1.05 },
  { id: 'wall_river_gate_ne', x: -20, z: -68, halfW: 7.2, halfD: 1.2, rotY: Math.PI / 2 - 0.48, height: 2.3, jumpClearY: 1.05 },
  { id: 'wall_river_gate_sw', x: 20, z: 68, halfW: 7.2, halfD: 1.2, rotY: Math.PI / 2 - 0.48, height: 2.3, jumpClearY: 1.05 },
  // Fortress curtain walls guarding inner base approaches (leaving >= 11m lane gates)
  { id: 'wall_fortress_w_blue', x: -80, z: 62, halfW: 7.0, halfD: 1.25, rotY: 0.72, height: 2.45, jumpClearY: 1.05 },
  { id: 'wall_fortress_e_red', x: 80, z: -62, halfW: 7.0, halfD: 1.25, rotY: 0.72, height: 2.45, jumpClearY: 1.05 },
  { id: 'wall_fortress_s_blue', x: -62, z: 80, halfW: 7.0, halfD: 1.25, rotY: 0.85, height: 2.45, jumpClearY: 1.05 },
  { id: 'wall_fortress_n_red', x: 62, z: -80, halfW: 7.0, halfD: 1.25, rotY: 0.85, height: 2.45, jumpClearY: 1.05 },
  // Outer corner bastion ridges
  { id: 'wall_outer_bend_nw', x: -82, z: -82, halfW: 8.2, halfD: 1.25, rotY: -Math.PI / 4, height: 2.4, jumpClearY: 1.05 },
  { id: 'wall_outer_bend_se', x: 82, z: 82, halfW: 8.2, halfD: 1.25, rotY: -Math.PI / 4, height: 2.4, jumpClearY: 1.05 },
  // Deep mid-side jungle ambush dividers
  { id: 'wall_mid_cross_blue_w', x: -49, z: 17, halfW: 7.4, halfD: 1.2, rotY: -0.35, height: 2.3, jumpClearY: 1.05 },
  { id: 'wall_mid_cross_red_e', x: 49, z: -17, halfW: 7.4, halfD: 1.2, rotY: -0.35, height: 2.3, jumpClearY: 1.05 },
  { id: 'wall_mid_cross_blue_s', x: -17, z: 49, halfW: 7.4, halfD: 1.2, rotY: Math.PI / 2 + 0.35, height: 2.3, jumpClearY: 1.05 },
  { id: 'wall_mid_cross_red_n', x: 17, z: -49, halfW: 7.4, halfD: 1.2, rotY: Math.PI / 2 + 0.35, height: 2.3, jumpClearY: 1.05 },
  // Outer wing corridor ridges
  { id: 'wall_lane_wing_top_b', x: -90, z: -62, halfW: 7.4, halfD: 1.2, rotY: Math.PI / 2 - 0.15, height: 2.3, jumpClearY: 1.05 },
  { id: 'wall_lane_wing_bot_r', x: 90, z: 62, halfW: 7.4, halfD: 1.2, rotY: Math.PI / 2 - 0.15, height: 2.3, jumpClearY: 1.05 },
  { id: 'wall_lane_wing_bot_b', x: 62, z: 90, halfW: 7.4, halfD: 1.2, rotY: 0.15, height: 2.3, jumpClearY: 1.05 },
  { id: 'wall_lane_wing_top_r', x: -62, z: -90, halfW: 7.4, halfD: 1.2, rotY: 0.15, height: 2.3, jumpClearY: 1.05 },
];

export const MOBA_CLIFF_ANCHORS: ReadonlyArray<readonly [number, number, number]> = [
  [-74, 62, 3.2],
  [-52, 36, 3.0],
  [-34, 52, 2.8],
  [-86, 18, 3.2],
  [-18, 86, 3.2],
  [-62, 74, 2.6],
  [-76, 32, 2.8],
  [-32, 76, 2.8],
  [74, -62, 3.2],
  [52, -36, 3.0],
  [34, -52, 2.8],
  [86, -18, 3.2],
  [18, -86, 3.2],
  [62, -74, 2.6],
  [76, -32, 2.8],
  [32, -76, 2.8],
  [-72, -52, 3.4],
  [-52, -72, 3.4],
  [-76, -74, 3.8],
  [72, 52, 3.4],
  [52, 72, 3.4],
  [76, 74, 3.8],
];

export interface MobaBuffArcWallSpec {
  id: string;
  x: number;
  z: number;
  /** Centerline radius of the curved C-shaped retaining wall around the buff pit. */
  radius: number;
  /** Half-thickness of the curved wall radially. */
  halfThickness: number;
  /** Angle (radians in XZ, atan2(dz, dx)) of the closed back center of the crescent. */
  backAngle: number;
  /** Half-angular span (radians) from backAngle on each side (e.g. 116 deg -> 232 deg total wall, 128 deg open mouth). */
  halfArcRad: number;
  height: number;
  jumpClearY: number;
  isBlueBuff: boolean;
}

/**
 * 4 diagonally symmetric (-x, -z) curved C-shaped retaining walls wrapping the back of each
 * Red/Blue Buff alcove. Knockbacks slam the buff solidly into the curved stone back wall so it
 * stays inside the pit; it only exits if struck straight out the open front mouth or kited out.
 */
export const MOBA_BUFF_ARC_WALLS: readonly MobaBuffArcWallSpec[] = [
  {
    id: 'buff_arc_blue_redbuff',
    x: -14,
    z: 66,
    radius: 7.8,
    halfThickness: 0.95,
    backAngle: Math.PI * 0.8,
    halfArcRad: (116 * Math.PI) / 180,
    height: 2.55,
    jumpClearY: 1.05,
    isBlueBuff: false,
  },
  {
    id: 'buff_arc_red_redbuff',
    x: 14,
    z: -66,
    radius: 7.8,
    halfThickness: 0.95,
    backAngle: -Math.PI * 0.2,
    halfArcRad: (116 * Math.PI) / 180,
    height: 2.55,
    jumpClearY: 1.05,
    isBlueBuff: false,
  },
  {
    id: 'buff_arc_blue_bluebuff',
    x: -66,
    z: 14,
    radius: 7.8,
    halfThickness: 0.95,
    backAngle: Math.PI * 0.7,
    halfArcRad: (116 * Math.PI) / 180,
    height: 2.55,
    jumpClearY: 1.05,
    isBlueBuff: true,
  },
  {
    id: 'buff_arc_red_bluebuff',
    x: 66,
    z: -14,
    radius: 7.8,
    halfThickness: 0.95,
    backAngle: -Math.PI * 0.3,
    halfArcRad: (116 * Math.PI) / 180,
    height: 2.55,
    jumpClearY: 1.05,
    isBlueBuff: true,
  },
];

export const MOBA_MONSTER_CAMPS: readonly MobaMonsterCampSpec[] = [
  // Symmetric Buffs (Blue & Red sides) — crisp, fun MOBA clear pace
  {
    id: 'camp_blue_redbuff',
    kind: 'red_buff',
    teamSide: 1,
    x: -14,
    z: 66,
    maxHp: 1900,
    atk: 70,
    firstSpawnSec: 30,
    respawnSec: 90,
    goldReward: 120,
    xpReward: 140,
    nameVi: 'Gấu Nham Thạch (Bùa Đỏ)',
    nameEn: 'Lava Bear (Red Buff)',
  },
  {
    id: 'camp_red_redbuff',
    kind: 'red_buff',
    teamSide: 2,
    x: 14,
    z: -66,
    maxHp: 1900,
    atk: 70,
    firstSpawnSec: 30,
    respawnSec: 90,
    goldReward: 120,
    xpReward: 140,
    nameVi: 'Gấu Nham Thạch (Bùa Đỏ)',
    nameEn: 'Lava Bear (Red Buff)',
  },
  {
    id: 'camp_blue_bluebuff',
    kind: 'blue_buff',
    teamSide: 1,
    x: -66,
    z: 14,
    maxHp: 1900,
    atk: 68,
    firstSpawnSec: 30,
    respawnSec: 90,
    goldReward: 120,
    xpReward: 140,
    nameVi: 'Cá Voi Băng (Bùa Xanh)',
    nameEn: 'Frost Whale (Blue Buff)',
  },
  {
    id: 'camp_red_bluebuff',
    kind: 'blue_buff',
    teamSide: 2,
    x: 66,
    z: -14,
    maxHp: 1900,
    atk: 68,
    firstSpawnSec: 30,
    respawnSec: 90,
    goldReward: 120,
    xpReward: 140,
    nameVi: 'Cá Voi Băng (Bùa Xanh)',
    nameEn: 'Frost Whale (Blue Buff)',
  },
  // 4 Small Camps Blue Side + Exact Mirrors Red Side
  {
    id: 'camp_blue_wolves',
    kind: 'wolves',
    teamSide: 1,
    x: -62,
    z: 40,
    maxHp: 820,
    atk: 40,
    firstSpawnSec: 30,
    respawnSec: 60,
    goldReward: 75,
    xpReward: 90,
    nameVi: 'Bầy Sói Rừng',
    nameEn: 'Forest Wolves',
  },
  {
    id: 'camp_red_wolves',
    kind: 'wolves',
    teamSide: 2,
    x: 62,
    z: -40,
    maxHp: 820,
    atk: 40,
    firstSpawnSec: 30,
    respawnSec: 60,
    goldReward: 75,
    xpReward: 90,
    nameVi: 'Bầy Sói Rừng',
    nameEn: 'Forest Wolves',
  },
  {
    id: 'camp_blue_crab',
    kind: 'giant_crab',
    teamSide: 1,
    x: -42,
    z: 82,
    maxHp: 900,
    atk: 42,
    firstSpawnSec: 30,
    respawnSec: 60,
    goldReward: 80,
    xpReward: 95,
    nameVi: 'Cua Khổng Lồ',
    nameEn: 'Giant Reef Crab',
  },
  {
    id: 'camp_red_crab',
    kind: 'giant_crab',
    teamSide: 2,
    x: 42,
    z: -82,
    maxHp: 900,
    atk: 42,
    firstSpawnSec: 30,
    respawnSec: 60,
    goldReward: 80,
    xpReward: 95,
    nameVi: 'Cua Khổng Lồ',
    nameEn: 'Giant Reef Crab',
  },
  {
    id: 'camp_blue_baboon',
    kind: 'baboon_swordsman',
    teamSide: 1,
    x: -80,
    z: 34,
    maxHp: 880,
    atk: 45,
    firstSpawnSec: 30,
    respawnSec: 60,
    goldReward: 80,
    xpReward: 95,
    nameVi: 'Khỉ Đầu Chó Kiếm Sĩ',
    nameEn: 'Humandrill Swordsman',
  },
  {
    id: 'camp_red_baboon',
    kind: 'baboon_swordsman',
    teamSide: 2,
    x: 80,
    z: -34,
    maxHp: 880,
    atk: 45,
    firstSpawnSec: 30,
    respawnSec: 60,
    goldReward: 80,
    xpReward: 95,
    nameVi: 'Khỉ Đầu Chó Kiếm Sĩ',
    nameEn: 'Humandrill Swordsman',
  },
  {
    id: 'camp_blue_ostrich',
    kind: 'sea_ostrich',
    teamSide: 1,
    x: -24,
    z: 34,
    maxHp: 760,
    atk: 37,
    firstSpawnSec: 30,
    respawnSec: 60,
    goldReward: 70,
    xpReward: 85,
    nameVi: 'Chim Đà Điểu Biển',
    nameEn: 'Sea Ostrich',
  },
  {
    id: 'camp_red_ostrich',
    kind: 'sea_ostrich',
    teamSide: 2,
    x: 24,
    z: -34,
    maxHp: 760,
    atk: 37,
    firstSpawnSec: 30,
    respawnSec: 60,
    goldReward: 70,
    xpReward: 85,
    nameVi: 'Chim Đà Điểu Biển',
    nameEn: 'Sea Ostrich',
  },
  // River Epics
  {
    id: 'camp_river_seaking',
    kind: 'sea_king',
    teamSide: 0,
    x: 54,
    z: 54,
    maxHp: 3800,
    atk: 100,
    firstSpawnSec: 120,
    respawnSec: 180,
    goldReward: 250,
    xpReward: 300,
    nameVi: 'Thủy Quái Sea King',
    nameEn: 'River Sea King',
  },
  {
    id: 'camp_river_kraken',
    kind: 'kraken',
    teamSide: 0,
    x: -54,
    z: -54,
    maxHp: 5200,
    atk: 130,
    firstSpawnSec: 480,
    respawnSec: 240,
    goldReward: 400,
    xpReward: 450,
    nameVi: 'Kraken Tà Thần',
    nameEn: 'Abyssal Kraken',
  },
];

export const MOBA_MAP_CONFIG = {
  mapSize: 240,
  halfSize: 120,
  laneWidth: 10,
  riverHalfWidth: 11,
  riverSlowPct: 0.10,
  bases: {
    blue: {
      fountain: { x: -108, z: 108, radius: 14, healPerSecPct: 0.22, laserDamage: 9999 },
      shopRadius: 24,
      nexus: { x: -90, z: 90 },
    },
    red: {
      fountain: { x: 108, z: -108, radius: 14, healPerSecPct: 0.22, laserDamage: 9999 },
      shopRadius: 24,
      nexus: { x: 90, z: -90 },
    },
  },
  towers: {
    /** Three towers in a row would drag the end of a match out: walls wear down, a little more every minute. */
    wear: { fromSec: 600, perMinute: 0.07, max: 2 },
    outer: {
      maxHp: 5200,
      armorPct: 0.18,
      earlyArmorPct: 0.62,
      earlyArmorDurationSec: 300,
      range: 18,
      baseDamage: 320,
      consecutiveBonusPct: 0.25,
      maxConsecutiveStacks: 4,
      teamGoldReward: 260,
    },
    inner: {
      maxHp: 6400,
      armorPct: 0.22,
      earlyArmorPct: 0.68,
      earlyArmorDurationSec: 300,
      range: 19,
      baseDamage: 410,
      consecutiveBonusPct: 0.28,
      maxConsecutiveStacks: 4,
      teamGoldReward: 300,
    },
    base: {
      maxHp: 8400,
      armorPct: 0.28,
      earlyArmorPct: 0.72,
      earlyArmorDurationSec: 300,
      range: 20,
      baseDamage: 500,
      consecutiveBonusPct: 0.30,
      maxConsecutiveStacks: 4,
      teamGoldReward: 340,
    },
    nexus: {
      maxHp: 16000,
      armorPct: 0.40,
      earlyArmorPct: 0.80,
      earlyArmorDurationSec: 300,
      range: 23,
      baseDamage: 780,
      consecutiveBonusPct: 0.38,
      maxConsecutiveStacks: 5,
    },
  },
  /**
   * A match that is still undecided here presses toward its end, a little more every minute (shares per minute):
   * stronger waves, longer falls and weaker walls. Nothing of this counts before.
   */
  late: { fromSec: 1080, waveHp: 0.18, waveAtk: 0.13, waveMax: 4, fall: 0.1, fallMax: 2, wall: 0.22, wallMax: 4 },
  minions: {
    firstWaveSec: 45,
    waveIntervalSec: 30,
    meleePerWave: 3,
    rangedPerWave: 2,
    cannonEveryNWaves: 3,
    superMinionUnlockSec: 780,
    xpShareRadius: 12,
    goldLastHit: { melee: 45, ranged: 35, cannon: 95, super: 110, mini_kraken: 140 },
    xpValue: { melee: 58, ranged: 42, cannon: 110, super: 125, mini_kraken: 150 },
  },
  jungle: {
    leashRadius: 18,
    buffDurationSec: 70,
    krakenBuffDurationSec: 90,
    bossEvolutionSec: 600,
  },
  visionRadii: {
    hero: 16,
    /** A hero who has waited in a bush for a moment watches the ground around it. */
    lurk: 22,
    minion: 10,
    tower: 24,
    fountain: 20,
  },
  economy: {
    startingGold: 500,
    passiveGoldPerSec: 3,
    maxLevel: 16,
    recallChannelSec: 6,
    surrenderUnlockSec: 480,
    surrenderVotesRequired: 3,
    disconnectGraceSec: 90,
    readyCheckDurationSec: 10,
    readyDeclineLockSec: 120,
    assistWindowSec: 10,
    maxItemSlots: 6,
  },
  eloMatchmaking: {
    baseTolerance: 150,
    expandStep: 50,
    expandIntervalSec: 20,
    maxTolerance: 400,
  },
} as const;

export const MOBA_ITEMS_CATALOG: readonly MobaItemSpec[] = [
  {
    id: 'moba_boots_soru',
    nameVi: 'Giày Tốc Hành Soru',
    nameEn: 'Soru Swift Boots',
    cost: 680,
    category: 'BOOTS',
    stats: { speedPct: 16, atk: 12 },
    descVi: '+16% Tốc Chạy · +12 Công Vật Lý',
    descEn: '+16% Move Speed · +12 Attack Power',
    accentHex: '#38bdf8',
  },
  {
    id: 'moba_boots_haki',
    nameVi: 'Giày Kiên Cường Hải Tặc',
    nameEn: 'Corsair Guard Boots',
    cost: 710,
    category: 'BOOTS',
    stats: { speedPct: 15, armor: 18, hp: 180 },
    descVi: '+15% Tốc Chạy · +18 Giáp · +180 HP',
    descEn: '+15% Move Speed · +18 Armor · +180 HP',
    accentHex: '#94a3b8',
  },
  {
    id: 'moba_wado_blade',
    nameVi: 'Thanh Kiếm Wado Ichimonji',
    nameEn: 'Wado Ichimonji',
    cost: 1450,
    category: 'ATK',
    stats: { atk: 42, speedPct: 6 },
    descVi: '+42 Công · +6% Tốc Chạy',
    descEn: '+42 Attack · +6% Move Speed',
    accentHex: '#f8fafc',
  },
  {
    id: 'moba_enma_katana',
    nameVi: 'Ma Kiếm Enma (Tối Thượng)',
    nameEn: 'Cursed Blade Enma',
    cost: 2450,
    category: 'ATK',
    stats: { atk: 88, lifestealPct: 14 },
    descVi: '+88 Công · +14% Hút Máu Chiến Đấu',
    descEn: '+88 Attack · +14% Lifesteal',
    accentHex: '#a855f7',
  },
  {
    id: 'moba_shanks_saber',
    nameVi: 'Đao Đỏ Gryphon Bá Vương',
    nameEn: 'Gryphon Conqueror Saber',
    cost: 2650,
    category: 'HAKI',
    stats: { atk: 76, cdrPct: 15, hp: 280 },
    descVi: '+76 Công · +15% Giảm Hồi Chiêu · +280 HP',
    descEn: '+76 Attack · +15% CDR · +280 HP',
    accentHex: '#ef4444',
  },
  {
    id: 'moba_seaprism_plate',
    nameVi: 'Giáp Đá Hải Lâu Thạch',
    nameEn: 'Seaprism Aegis Plate',
    cost: 1950,
    category: 'DEF',
    stats: { hp: 850, armor: 42 },
    descVi: '+850 HP Tối Đa · +42 Giáp Vật Lý',
    descEn: '+850 Max HP · +42 Armor',
    accentHex: '#06b6d4',
  },
  {
    id: 'moba_germa_suit',
    nameVi: 'Bộ Giáp Chiến Germa 66',
    nameEn: 'Germa 66 Raid Suit',
    cost: 2100,
    category: 'DEF',
    stats: { hp: 620, armor: 28, speedPct: 10, cdrPct: 12 },
    descVi: '+620 HP · +28 Giáp · +10% Tốc · +12% Hồi Chiêu',
    descEn: '+620 HP · +28 Armor · +10% Speed · +12% CDR',
    accentHex: '#facc15',
  },
  {
    id: 'moba_marco_plume',
    nameVi: 'Lông Vũ Phượng Hoàng Marco',
    nameEn: "Marco's Phoenix Plume",
    cost: 2350,
    category: 'DEF',
    stats: { hp: 780, armor: 34, cdrPct: 10 },
    descVi: '+780 HP · +34 Giáp · +10% Hồi Chiêu',
    descEn: '+780 HP · +34 Armor · +10% CDR',
    accentHex: '#22d3ee',
  },
  {
    id: 'moba_zeus_tact',
    nameVi: 'Gậy Thời Tiết Thần Sấm Zeus',
    nameEn: 'Zeus Clima-Tact Core',
    cost: 2150,
    category: 'HAKI',
    stats: { atk: 65, cdrPct: 20, speedPct: 8 },
    descVi: '+65 Công · +20% Giảm Hồi Chiêu · +8% Tốc Chạy',
    descEn: '+65 Attack · +20% CDR · +8% Move Speed',
    accentHex: '#f59e0b',
  },
  {
    id: 'moba_haki_gauntlet',
    nameVi: 'Hộ Uyển Haki Lưu Anh',
    nameEn: 'Ryuo Haki Gauntlet',
    cost: 1680,
    category: 'HAKI',
    stats: { atk: 46, hp: 360, cdrPct: 10 },
    descVi: '+46 Công · +360 HP · +10% Giảm Hồi Chiêu',
    descEn: '+46 Attack · +360 HP · +10% CDR',
    accentHex: '#f43f5e',
  },
  {
    id: 'moba_kaido_scale',
    nameVi: 'Vảy Thanh Long Tứ Hoàng',
    nameEn: 'Azure Dragon Scale',
    cost: 2550,
    category: 'DEF',
    stats: { hp: 1150, armor: 52 },
    descVi: '+1,150 HP Tối Đa · +52 Giáp Chiến Đấu',
    descEn: '+1,150 Max HP · +52 Armor',
    accentHex: '#10b981',
  },
  {
    id: 'moba_ragnir_orb',
    nameVi: 'Lõi Sấm Sét Ragnir Elbaf',
    nameEn: 'Elbaf Ragnir Storm Core',
    cost: 2700,
    category: 'ATK',
    stats: { atk: 96, hp: 300, cdrPct: 10 },
    descVi: '+96 Công Tối Thượng · +300 HP · +10% Hồi Chiêu',
    descEn: '+96 Supreme Attack · +300 HP · +10% CDR',
    accentHex: '#8b5cf6',
  },
  {
    id: 'moba_boots_geppo',
    nameVi: 'Giày Không Bước Geppo',
    nameEn: 'Geppo Skywalk Boots',
    cost: 740,
    category: 'BOOTS',
    stats: { speedPct: 18, cdrPct: 10 },
    descVi: '+18% Tốc Chạy · +10% Giảm Hồi Chiêu',
    descEn: '+18% Move Speed · +10% CDR',
    accentHex: '#0ea5e9',
  },
  {
    id: 'moba_shusui_blade',
    nameVi: 'Danh Kiếm Thu Thủy Shusui',
    nameEn: 'Black Blade Shusui',
    cost: 1850,
    category: 'ATK',
    stats: { atk: 62, critPct: 12 },
    descVi: '+62 Công Vật Lý · +12% Chí Mạng',
    descEn: '+62 Attack · +12% Crit Chance',
    accentHex: '#6366f1',
  },
  {
    id: 'moba_yoru_blackblade',
    nameVi: 'Hắc Kiếm Yoru',
    nameEn: 'Supreme Black Blade Yoru',
    cost: 2850,
    category: 'ATK',
    stats: { atk: 108, critPct: 20 },
    descVi: '+108 Công Tối Thượng · +20% Chí Mạng',
    descEn: '+108 Supreme Attack · +20% Crit Chance',
    accentHex: '#312e81',
  },
  {
    id: 'moba_murakumogiri',
    nameVi: 'Đại Đao Murakumogiri',
    nameEn: 'Murakumogiri Naginata',
    cost: 2600,
    category: 'ATK',
    stats: { atk: 90, hp: 450 },
    descVi: '+90 Công · +450 HP Tối Đa',
    descEn: '+90 Attack · +450 Max HP',
    accentHex: '#e11d48',
  },
  {
    id: 'moba_hassaikai_club',
    nameVi: 'Chùy Gai Hassaikai',
    nameEn: 'Hassaikai Kanabo',
    cost: 2300,
    category: 'ATK',
    stats: { atk: 78, hp: 350, armor: 15 },
    descVi: '+78 Công · +350 HP · +15 Giáp',
    descEn: '+78 Attack · +350 HP · +15 Armor',
    accentHex: '#7c3aed',
  },
  {
    id: 'moba_jozu_diamond',
    nameVi: 'Khiên Kim Cương Jozu',
    nameEn: 'Diamond Jozu Bulwark',
    cost: 2250,
    category: 'DEF',
    stats: { hp: 720, armor: 58 },
    descVi: '+720 HP Tối Đa · +58 Giáp Kim Cương',
    descEn: '+720 Max HP · +58 Armor',
    accentHex: '#67e8f9',
  },
  {
    id: 'moba_admiral_coat',
    nameVi: 'Áo Choàng Đô Đốc',
    nameEn: 'Admiral Justice Coat',
    cost: 1900,
    category: 'DEF',
    stats: { hp: 540, armor: 36, cdrPct: 12 },
    descVi: '+540 HP · +36 Giáp · +12% Hồi Chiêu',
    descEn: '+540 HP · +36 Armor · +12% CDR',
    accentHex: '#f1f5f9',
  },
  {
    id: 'moba_ope_heart',
    nameVi: 'Trái Tim Ope-Ope',
    nameEn: 'Ope-Ope Room Core',
    cost: 2200,
    category: 'HAKI',
    stats: { atk: 58, cdrPct: 25, hp: 320 },
    descVi: '+58 Công · +25% Giảm Hồi Chiêu · +320 HP',
    descEn: '+58 Attack · +25% CDR · +320 Max HP',
    accentHex: '#ec4899',
  },
  {
    id: 'moba_strawhat_crest',
    nameVi: 'Mũ Rơm Truyền Thuyết',
    nameEn: 'Straw Hat Crown',
    cost: 2400,
    category: 'HAKI',
    stats: { atk: 66, hp: 420, speedPct: 10, cdrPct: 10 },
    descVi: '+66 Công · +420 HP · +10% Tốc · +10% Hồi Chiêu',
    descEn: '+66 Attack · +420 HP · +10% Speed · +10% CDR',
    accentHex: '#fbbf24',
  },
  {
    id: 'moba_kabuto_bow',
    nameVi: 'Nỏ Súng Kabuto',
    nameEn: 'Black Kabuto Slingshot',
    cost: 1950,
    category: 'CRIT',
    stats: { atk: 56, critPct: 25, speedPct: 10 },
    descVi: '+56 Công · +25% Chí Mạng · +10% Tốc Chạy',
    descEn: '+56 Attack · +25% Crit Chance · +10% Move Speed',
    accentHex: '#84cc16',
  },
  {
    id: 'moba_rumble_elixir',
    nameVi: 'Viên Biến Hình Rumble',
    nameEn: 'Rumble Battle Core',
    cost: 1750,
    category: 'CRIT',
    stats: { atk: 48, lifestealPct: 18, critPct: 15 },
    descVi: '+48 Công · +18% Hút Máu · +15% Chí Mạng',
    descEn: '+48 Attack · +18% Lifesteal · +15% Crit Chance',
    accentHex: '#f97316',
  },
  {
    id: 'moba_kikoku_blade',
    nameVi: 'Yêu Đao Kikoku',
    nameEn: 'Cursed Nodachi Kikoku',
    cost: 2500,
    category: 'CRIT',
    stats: { atk: 82, critPct: 20, lifestealPct: 16 },
    descVi: '+82 Công · +20% Chí Mạng · +16% Hút Máu',
    descEn: '+82 Attack · +20% Crit Chance · +16% Lifesteal',
    accentHex: '#be123c',
  },
  {
    id: 'moba_yomi_revive',
    nameVi: 'Giáp Hộ Mệnh Yomi-Yomi · Hồi Sinh',
    nameEn: 'Yomi-Yomi Guardian Armor (Revive)',
    cost: 2550,
    category: 'SPECIAL',
    stats: { hp: 550, armor: 42, revivePassive: true },
    descVi: '+550 HP · +42 Giáp · Nội tại: Hồi sinh 48% HP + Khiên (150s)',
    descEn: '+550 HP · +42 Armor · Passive: Revive with 48% HP + Shield (150s CD)',
    accentHex: '#22d3ee',
  },
  {
    id: 'moba_bari_aegis',
    nameVi: 'Khiên Kết Giới Bari-Bari',
    nameEn: 'Bari-Bari Barrier Aegis',
    cost: 2300,
    category: 'DEF',
    stats: { hp: 700, armor: 42, lifelineShield: true },
    descVi: '+700 HP · +42 Giáp · Nội tại: Khiên +25% HP khi dưới 30% máu (45s)',
    descEn: '+700 HP · +42 Armor · Passive: +25% Max HP Lifeline Shield below 30% HP (45s CD)',
    accentHex: '#38bdf8',
  },
  {
    id: 'moba_magellan_fang',
    nameVi: 'Nanh Độc Hydra Magellan',
    nameEn: 'Venom Hydra Fang',
    cost: 2200,
    category: 'SPECIAL',
    stats: { atk: 70, armorPenPct: 15, antiHealPct: 45 },
    descVi: '+70 Công · +15% Xuyên Giáp · Giảm 45% Hồi Máu Địch (4s)',
    descEn: '+70 Attack · +15% Armor Pen · Inflicts 45% Anti-Heal (4s)',
    accentHex: '#a855f7',
  },
  {
    id: 'moba_kidd_thornmail',
    nameVi: 'Giáp Gai Từ Trường Punk',
    nameEn: 'Punk Magnetic Thornmail',
    cost: 2250,
    category: 'DEF',
    stats: { hp: 680, armor: 55, thornsPct: 22 },
    descVi: '+680 HP · +55 Giáp · Phản 22% Sát Thương Cận Chiến',
    descEn: '+680 HP · +55 Armor · Reflects 22% Close-Range Damage',
    accentHex: '#dc2626',
  },
  {
    id: 'moba_ace_mera_spear',
    nameVi: 'Hỏa Thương Mera-Mera',
    nameEn: 'Flame Emperor Mera Spear',
    cost: 2400,
    category: 'ATK',
    stats: { atk: 84, armorPenPct: 28, attackSpeedPct: 10 },
    descVi: '+84 Công · +28% Xuyên Giáp · +10% Tốc Đánh',
    descEn: '+84 Attack · +28% Armor Pen · +10% Attack Speed',
    accentHex: '#f97316',
  },
  {
    id: 'moba_kizaru_boots',
    nameVi: 'Giày Ánh Sáng Pika-Pika',
    nameEn: 'Pika-Pika Light Greaves',
    cost: 760,
    category: 'BOOTS',
    stats: { speedPct: 20, attackSpeedPct: 22 },
    descVi: '+20% Tốc Chạy · +22% Tốc Đánh',
    descEn: '+20% Move Speed · +22% Attack Speed',
    accentHex: '#fde047',
  },
  {
    id: 'moba_katakuri_mole',
    nameVi: 'Đinh Ba Mogura Thức Tỉnh',
    nameEn: 'Awakened Mogura Trident',
    cost: 2650,
    category: 'ATK',
    stats: { atk: 92, attackSpeedPct: 25, lifestealPct: 14 },
    descVi: '+92 Công · +25% Tốc Đánh · +14% Hút Máu',
    descEn: '+92 Attack · +25% Attack Speed · +14% Lifesteal',
    accentHex: '#ec4899',
  },
  {
    id: 'moba_sabos_claw',
    nameVi: 'Long Trảo Haki Hỏa Quyền',
    nameEn: 'Ryuo Dragon Claw',
    cost: 2450,
    category: 'HAKI',
    stats: { atk: 74, armorPenPct: 32, cdrPct: 15 },
    descVi: '+74 Công · +32% Xuyên Giáp · +15% Giảm Hồi Chiêu',
    descEn: '+74 Attack · +32% Armor Pen · +15% CDR',
    accentHex: '#fb923c',
  },
  {
    id: 'moba_kuzan_ice_cloak',
    nameVi: 'Áo Choàng Băng Giá Hie-Hie',
    nameEn: 'Ice Age Glacial Cloak',
    cost: 2150,
    category: 'DEF',
    stats: { hp: 820, armor: 40, cdrPct: 15, antiHealPct: 35 },
    descVi: '+820 HP · +40 Giáp · +15% Giảm Hồi Chiêu · Giảm 35% Hồi Máu',
    descEn: '+820 HP · +40 Armor · +15% CDR · 35% Anti-Heal',
    accentHex: '#67e8f9',
  },
  {
    id: 'moba_blackbeard_yami',
    nameVi: 'Hắc Cầu Yami-Yami Hút Hồn',
    nameEn: 'Yami-Yami Void Core',
    cost: 2750,
    category: 'SPECIAL',
    stats: { atk: 85, hp: 480, lifestealPct: 22, armorPenPct: 20 },
    descVi: '+85 Công · +480 HP · +22% Hút Máu · +20% Xuyên Giáp',
    descEn: '+85 Attack · +480 HP · +22% Lifesteal · +20% Armor Pen',
    accentHex: '#6d28d9',
  },
  {
    id: 'moba_zoro_sandai',
    nameVi: 'Quỷ Kiếm Sandai Kitetsu',
    nameEn: 'Cursed Sandai Kitetsu',
    cost: 2150,
    category: 'CRIT',
    stats: { atk: 68, critPct: 22, attackSpeedPct: 20 },
    descVi: '+68 Công · +22% Chí Mạng · +20% Tốc Đánh',
    descEn: '+68 Attack · +22% Crit Chance · +20% Attack Speed',
    accentHex: '#e11d48',
  },
  {
    id: 'moba_roger_ace_blade',
    nameVi: 'Đại Bảo Kiếm Ace · Vua Hải Tặc',
    nameEn: 'Pirate King Cutlass Ace',
    cost: 3100,
    category: 'SPECIAL',
    stats: { atk: 115, critPct: 20, armorPenPct: 25, lifestealPct: 15 },
    descVi: '+115 Công · +20% Chí Mạng · +25% Xuyên Giáp · +15% Hút Máu',
    descEn: '+115 Attack · +20% Crit Chance · +25% Armor Pen · +15% Lifesteal',
    accentHex: '#facc15',
  },
  {
    id: 'moba_guardian_armor',
    nameVi: 'Giáp Thiên Sứ Hoàng Kim · Hộ Mệnh',
    nameEn: 'Seraphic Pirate Guardian Armor',
    cost: 2600,
    category: 'DEF',
    stats: { hp: 620, armor: 46, revivePassive: true },
    descVi: '+620 HP · +46 Giáp · Nội tại: Hồi sinh 48% HP + Khiên Thánh (150s)',
    descEn: '+620 HP · +46 Armor · Passive: Revive with 48% HP + Sacred Shield (150s CD)',
    accentHex: '#fbbf24',
  },
  {
    id: 'moba_death_sickle',
    nameVi: 'Liềm Đoạt Mệnh · Lưỡi Hái Tử Thần',
    nameEn: "Death's Sickle · Soul Reaver",
    cost: 2150,
    category: 'SPECIAL',
    stats: { atk: 74, cdrPct: 12, deathImmunityPassive: true },
    descVi: '+74 Công · +12% Giảm Hồi Chiêu · Nội tại: Bất tử 1.25s + Tăng Tốc khi chịu đòn chí tử (90s)',
    descEn: '+74 Attack · +12% CDR · Passive: 1.25s Death Immunity + Speed Surge on lethal hit (90s CD)',
    accentHex: '#f43f5e',
  },
  {
    id: 'moba_soul_grimoire',
    nameVi: 'Sách Truy Hồn · Cổ Thư Ohara',
    nameEn: 'Ohara Soulbreaker Grimoire',
    cost: 2100,
    category: 'HAKI',
    stats: { atk: 76, hp: 460, cdrPct: 15, antiHealPct: 45 },
    descVi: '+76 Công · +460 HP · +15% Giảm Hồi Chiêu · Giảm 45% Hồi Máu & Hút Máu địch (4s)',
    descEn: '+76 Attack · +460 HP · +15% CDR · Inflicts 45% Anti-Heal (4s)',
    accentHex: '#c084fc',
  },
  {
    id: 'moba_tank_iron_greaves',
    nameVi: 'Ủng Thép Bất Khuất',
    nameEn: 'Unbroken Iron Greaves',
    cost: 1150,
    category: 'BOOTS',
    stats: { speedPct: 12, armor: 22, tenacityPct: 20 },
    descVi: 'Giày đỡ đòn · +12% Tốc Chạy · +22 Giáp · Nội tại: bị khống chế ngắn hơn 20%',
    descEn: 'Tank boots · +12% Move Speed · +22 Armor · Passive: control effects 20% shorter',
    accentHex: '#94a3b8',
  },
  {
    id: 'moba_tank_magma_mail',
    nameVi: 'Giáp Nham Thạch Đáy Biển',
    nameEn: 'Seabed Magma Mail',
    cost: 2050,
    category: 'DEF',
    stats: { hp: 820, armor: 34, burnAura: 14 },
    descVi: '+820 HP · +34 Giáp · Nội tại: thiêu đốt tướng và lính địch trong 5 m mỗi giây',
    descEn: '+820 HP · +34 Armor · Passive: burns enemy heroes and minions within 5 m every second',
    accentHex: '#fb6a2a',
  },
  {
    id: 'moba_tank_oath_banner',
    nameVi: 'Khiên Thề Thuyền Trưởng',
    nameEn: "Captain's Oath Shield",
    cost: 2150,
    category: 'DEF',
    stats: { hp: 700, armor: 36, cdrPct: 12, rallyShieldPct: 9 },
    descVi: '+700 HP · +36 Giáp · +12% Hồi Chiêu · Nội tại: khống chế trúng tướng địch sẽ tạo khiên cho cả nhóm đứng gần (12 giây)',
    descEn: '+700 HP · +36 Armor · +12% CDR · Passive: controlling an enemy hero shields you and nearby allies (12s)',
    accentHex: '#facc15',
  },
  {
    id: 'moba_tank_frost_anchor',
    nameVi: 'Mỏ Neo Băng Hải',
    nameEn: 'Frozen Sea Anchor',
    cost: 2100,
    category: 'DEF',
    stats: { hp: 640, armor: 54, chillPct: 25 },
    descVi: '+640 HP · +54 Giáp · Nội tại: tướng đánh bạn ở gần bị chậm 25% trong 0,9 giây',
    descEn: '+640 HP · +54 Armor · Passive: heroes who strike you up close are slowed 25% for 0.9s',
    accentHex: '#7dd3fc',
  },
  {
    id: 'moba_tank_giant_heart',
    nameVi: 'Trái Tim Người Khổng Lồ',
    nameEn: "Giant's Heart",
    cost: 2450,
    category: 'DEF',
    stats: { hp: 1450, regenPct: 2.5 },
    descVi: '+1,450 HP Tối Đa · Nội tại: rời giao tranh 5 giây thì hồi 2,5% máu tối đa mỗi giây',
    descEn: '+1,450 Max HP · Passive: heals 2.5% max HP per second after 5s out of hero fights',
    accentHex: '#f43f5e',
  },
] as const;

/**
 * Jungle item stacks: every monster kill while carrying a jungle tool adds stacks (epic monsters
 * add more), up to MOBA_JUNGLE_MAX_STACKS. Stacks belong to the hero and power whichever tool is held.
 */
export const MOBA_JUNGLE_MAX_STACKS = 60;
export const MOBA_JUNGLE_STACKS_PER_KILL = { normal: 2, epic: 8 } as const;
/** Bonus per stack for each tool. */
export const MOBA_JUNGLE_STACK_BONUS: Record<string, { atk?: number; hp?: number; armor?: number; skillFlat?: number }> = {
  moba_jungle_hunter_cleaver: { atk: 1 },
  moba_jungle_beast_hide: { hp: 10, armor: 0.5 },
  moba_jungle_spirit_lantern: { skillFlat: 1 },
};

/** Jungle tools: only one per hero. Công (attack), Thủ (defense), Phép (skill power). */
export const MOBA_JUNGLE_ITEMS: readonly MobaItemSpec[] = [
  {
    id: 'moba_jungle_hunter_cleaver',
    nameVi: 'Đao Săn Thú Rusukaina · Rừng Công',
    nameEn: 'Rusukaina Hunter Cleaver · Jungle Attack',
    cost: 1650,
    category: 'JUNGLE',
    stats: { atk: 48, attackSpeedPct: 12, lifestealPct: 6, monsterDmgPct: 35, jungleGoldPct: 20 },
    descVi: 'Đi rừng · +48 Công · +12% Tốc Đánh · +6% Hút Máu · +35% Sát thương lên quái · +20% Vàng rừng · Tích tầng: hạ quái +2 tầng (quái lớn +8), mỗi tầng +1 Công, tối đa +60 Công',
    descEn: 'Jungle · +48 Attack · +12% Attack Speed · +6% Lifesteal · +35% Monster Damage · +20% Jungle Gold · Stacks: +2 per monster kill (+8 epic), +1 Attack each, up to +60 Attack',
    accentHex: '#f97316',
  },
  {
    id: 'moba_jungle_beast_hide',
    nameVi: 'Giáp Da Hải Vương · Rừng Thủ',
    nameEn: 'Sea King Hide · Jungle Defense',
    cost: 1650,
    category: 'JUNGLE',
    stats: { hp: 620, armor: 26, speedPct: 4, monsterDmgPct: 30, jungleGoldPct: 20 },
    descVi: 'Đi rừng · +620 HP · +26 Giáp · +4% Tốc Chạy · +30% Sát thương lên quái · +20% Vàng rừng · Tích tầng: hạ quái +2 tầng (quái lớn +8), mỗi tầng +10 HP và +0,5 Giáp, tối đa 60 tầng (+600 HP, +30 Giáp)',
    descEn: 'Jungle · +620 HP · +26 Armor · +4% Move Speed · +30% Monster Damage · +20% Jungle Gold · Stacks: +2 per monster kill (+8 epic), +10 HP and +0.5 Armor each, up to 60 stacks (+600 HP, +30 Armor)',
    accentHex: '#22c55e',
  },
  {
    id: 'moba_jungle_spirit_lantern',
    nameVi: 'Đèn Linh Hồn Rừng Sâu · Rừng Phép',
    nameEn: 'Deepwood Spirit Lantern · Jungle Magic',
    cost: 1650,
    category: 'JUNGLE',
    stats: { skillPowerPct: 20, cdrPct: 12, hp: 220, monsterDmgPct: 30, jungleGoldPct: 20 },
    descVi: 'Đi rừng · +20% Sức mạnh phép (sát thương Q/E/R) · +12% Giảm Hồi Chiêu · +220 HP · +30% Sát thương lên quái · +20% Vàng rừng · Tích tầng: hạ quái +2 tầng (quái lớn +8), mỗi tầng +1 Công phép (cộng vào mỗi đòn Q/E/R), tối đa +60 Công phép',
    descEn: 'Jungle · +20% Skill Power (Q/E/R damage) · +12% CDR · +220 HP · +30% Monster Damage · +20% Jungle Gold · Stacks: +2 per monster kill (+8 epic), +1 Magic Power each (added to every Q/E/R hit), up to +60 Magic Power',
    accentHex: '#a855f7',
  },
];

export const MOBA_PARTS: MobaItemSpec[] = [
  { id: 'part_blade', nameVi: 'Đoản kiếm', nameEn: 'Blade', cost: 160, category: 'SPECIAL', stats: { atk: 8 }, descVi: '+8 Công', descEn: '+8 ATK', accentHex: '#ffad74' },
  { id: 'part_plate', nameVi: 'Giáp ghép', nameEn: 'Plate', cost: 160, category: 'SPECIAL', stats: { armor: 6 }, descVi: '+6 Giáp', descEn: '+6 Armor', accentHex: '#70d1ff' },
  { id: 'part_heart', nameVi: 'Hồng ngọc', nameEn: 'Ruby', cost: 160, category: 'SPECIAL', stats: { hp: 90 }, descVi: '+90 HP', descEn: '+90 HP', accentHex: '#fb7185' },
  { id: 'part_stride', nameVi: 'Đế nhẹ', nameEn: 'Soles', cost: 160, category: 'SPECIAL', stats: { speedPct: 4 }, descVi: '+4 % Tốc chạy', descEn: '+4 % Speed', accentHex: '#55ddff' },
  { id: 'part_rune', nameVi: 'Ấn thời gian', nameEn: 'Rune', cost: 160, category: 'SPECIAL', stats: { cdrPct: 3 }, descVi: '+3 % Giảm hồi', descEn: '+3 % CDR', accentHex: '#c084fc' },
  { id: 'part_edge', nameVi: 'Đá mài', nameEn: 'Whetstone', cost: 160, category: 'SPECIAL', stats: { critPct: 3 }, descVi: '+3 % Chí mạng', descEn: '+3 % Crit', accentHex: '#ffdb67' },
  { id: 'part_fang', nameVi: 'Nanh đỏ', nameEn: 'Fang', cost: 160, category: 'SPECIAL', stats: { lifestealPct: 3 }, descVi: '+3 % Hút máu', descEn: '+3 % Drain', accentHex: '#fe5378' },
  { id: 'part_wind', nameVi: 'Lông vũ', nameEn: 'Feather', cost: 160, category: 'SPECIAL', stats: { attackSpeedPct: 5 }, descVi: '+5 % Tốc đánh', descEn: '+5 % Attack speed', accentHex: '#57ffd3' },
  { id: 'part_pierce', nameVi: 'Mũi xuyên', nameEn: 'Spike', cost: 160, category: 'SPECIAL', stats: { armorPenPct: 4 }, descVi: '+4 % Xuyên giáp', descEn: '+4 % Penetration', accentHex: '#ffa234' },
];

export const MOBA_ITEM_MAP: Record<string, MobaItemSpec> = Object.fromEntries(
  [...MOBA_ITEMS_CATALOG, ...MOBA_JUNGLE_ITEMS, ...MOBA_PARTS].map((item) => [item.id, item])
);
