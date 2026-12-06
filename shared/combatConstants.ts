/**
 * Shared Bounty ELO Ranking & Fair-Play Ranked Combat Constants
 * Ensures Ranked PvP remains 100% skill-based across C -> SSS+ tiers and VIP/F2P players.
 */

export type BountyRankTier =
  | 'ROOKIE'
  | 'SUPERNOVA'
  | 'WARLORD'
  | 'COMMANDER'
  | 'EMPEROR'
  | 'PIRATE_KING';

export interface BountyTierDefinition {
  id: BountyRankTier;
  titleVi: string;
  titleEn: string;
  minBounty: number;
  accentHex: string;
}

export const BOUNTY_RANK_TIERS: readonly BountyTierDefinition[] = [
  {
    id: 'ROOKIE',
    titleVi: 'Tân Binh Biển Đông',
    titleEn: 'East Blue Rookie',
    minBounty: 0,
    accentHex: '#94a3b8',
  },
  {
    id: 'SUPERNOVA',
    titleVi: 'Siêu Tân Tinh',
    titleEn: 'Worst Generation Supernova',
    minBounty: 100_000_000,
    accentHex: '#38bdf8',
  },
  {
    id: 'WARLORD',
    titleVi: 'Thất Vũ Hải',
    titleEn: 'Warlord of the Sea',
    minBounty: 300_000_000,
    accentHex: '#a855f7',
  },
  {
    id: 'COMMANDER',
    titleVi: 'Tư Lệnh Hoàng Đế',
    titleEn: 'Yonko Commander',
    minBounty: 800_000_000,
    accentHex: '#f97316',
  },
  {
    id: 'EMPEROR',
    titleVi: 'Tứ Hoàng Tân Thế Giới',
    titleEn: 'Emperor of the Sea',
    minBounty: 1_500_000_000,
    accentHex: '#ef4444',
  },
  {
    id: 'PIRATE_KING',
    titleVi: 'Vua Hải Tặc Tối Thượng',
    titleEn: 'Pirate Sovereign',
    minBounty: 3_000_000_000,
    accentHex: '#fbbf24',
  },
] as const;

export const INITIAL_BOUNTY_ELO = 30_000_000;

export function calculateBountyRankTier(bountyElo: number): BountyRankTier {
  const safe = Math.max(0, Math.floor(bountyElo));
  for (let i = BOUNTY_RANK_TIERS.length - 1; i >= 0; i--) {
    if (safe >= BOUNTY_RANK_TIERS[i].minBounty) {
      return BOUNTY_RANK_TIERS[i].id;
    }
  }
  return 'ROOKIE';
}

export function getBountyTierMeta(tier: BountyRankTier): BountyTierDefinition {
  return BOUNTY_RANK_TIERS.find((t) => t.id === tier) ?? BOUNTY_RANK_TIERS[0];
}

/**
 * Formats Berry bounty cleanly for Wanted Posters & Leaderboards (e.g. `3,000,000,000` or `1.52B ฿`).
 */
export function formatBountyCompact(bounty: number): string {
  const safe = Math.max(0, Math.round(bounty));
  if (safe >= 1_000_000_000) {
    return `${(safe / 1_000_000_000).toFixed(2)} Tỷ ฿`;
  }
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(0)} Triệu ฿`;
  }
  return `${safe.toLocaleString('en-US')} ฿`;
}

export function formatBountyFullPoster(bounty: number): string {
  return `${Math.max(0, Math.round(bounty)).toLocaleString('en-US')}-`;
}

/**
 * ELO-calibrated Bounty delta after a Ranked match:
 * - Protects Rookies from harsh losses while rewarding upsets against higher-Bounty rivals & win streaks!
 */
export function calculateBountyEloDelta(
  playerBounty: number,
  opponentBounty: number,
  didWin: boolean,
  winStreak = 0
): number {
  const scale = 250_000_000;
  const expected = 1 / (1 + Math.pow(10, (opponentBounty - playerBounty) / scale));
  const kFactor = playerBounty < 300_000_000 ? 68_000_000 : 54_000_000;
  const streakBonus = didWin && winStreak >= 2 ? Math.min(28_000_000, winStreak * 7_000_000) : 0;

  if (didWin) {
    return Math.round(Math.max(22_000_000, kFactor * (1 - expected) + streakBonus));
  }
  // Rookie shield: never drop below 15,000,000 Berry
  const rawLoss = Math.round(kFactor * expected * 0.68);
  const minFloor = 15_000_000;
  return -Math.min(rawLoss, Math.max(0, playerBounty - minFloor));
}

/**
 * Ranked PvP Normalization Rules:
 * Regardless of whether a fighter is Tier `C` (Namira/Leo) or Tier `SSS+` (Shanks/Roger),
 * Ranked PvP clamps base HP to 1,100 and caps transformation damage/armor multipliers so skill wins!
 */
export const RANKED_FAIR_PLAY_CAPS = {
  normalizedBaseHp: 1_100,
  maxDamageMultiplier: 1.24,
  maxArmorMultiplier: 1.18,
  botBackfillSeconds: 8,
  draftDurationSeconds: 30,
  ragequitForfeitSeconds: 15,
  treasureRushDurationSeconds: 180,
  treasureCaptureHoldSeconds: 4,
  treasureTripleDominationWinSeconds: 20,
} as const;
