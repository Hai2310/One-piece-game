/**
 * Shared One Piece Ranked Ladder System
 * 6 Pirate Tiers x 6 Divisions each (VI -> I), 100 RP per division (600 RP per tier).
 * Supports 3 Ranked Queues independently: RANKED_1V1, TREASURE_RUSH_2V2, RANKED_TAG_3V3.
 */

export type RankedQueueMode = 'RANKED_1V1' | 'TREASURE_RUSH_2V2' | 'RANKED_TAG_3V3';

export type RankedTierId =
  | 'EAST_BLUE'
  | 'GRAND_LINE'
  | 'SUPERNOVA'
  | 'WARLORD'
  | 'YONKO'
  | 'PIRATE_KING';

export interface RankedTierDef {
  id: RankedTierId;
  titleVi: string;
  metalVi: string;
  accentHex: string;
  secondaryHex: string;
  rewardTitleVi: string;
  rewardFrameName: string;
  minRp: number;
}

export const DIVISION_LABELS = ['VI', 'V', 'IV', 'III', 'II', 'I'] as const;
export type DivisionLabel = (typeof DIVISION_LABELS)[number];
export const RP_PER_DIVISION = 100;
export const DIVISIONS_PER_TIER = 6;
export const RP_PER_TIER = RP_PER_DIVISION * DIVISIONS_PER_TIER; // 600

export const RANKED_TIERS: readonly RankedTierDef[] = [
  {
    id: 'EAST_BLUE',
    titleVi: 'Tân Binh Biển Đông',
    metalVi: 'Đồng',
    accentHex: '#b45309',
    secondaryHex: '#f59e0b',
    rewardTitleVi: 'Danh Hiệu: Thủy Thủ Mới Nổi',
    rewardFrameName: 'Khung Truy Nã Đồng',
    minRp: 0,
  },
  {
    id: 'GRAND_LINE',
    titleVi: 'Hải Tặc Grand Line',
    metalVi: 'Bạc',
    accentHex: '#94a3b8',
    secondaryHex: '#e2e8f0',
    rewardTitleVi: 'Danh Hiệu: Chinh Phục Log Pose',
    rewardFrameName: 'Khung Hải Trình Bạc',
    minRp: 600,
  },
  {
    id: 'SUPERNOVA',
    titleVi: 'Siêu Tân Tinh',
    metalVi: 'Vàng',
    accentHex: '#facc15',
    secondaryHex: '#fef08a',
    rewardTitleVi: 'Danh Hiệu: Thế Hệ Tồi Tệ Nhất',
    rewardFrameName: 'Khung Truy Nã Hoàng Kim',
    minRp: 1200,
  },
  {
    id: 'WARLORD',
    titleVi: 'Thất Vũ Hải',
    metalVi: 'Bạch Kim',
    accentHex: '#22d3ee',
    secondaryHex: '#a5f3fc',
    rewardTitleVi: 'Danh Hiệu: Thất Vũ Hải Hoàng Gia',
    rewardFrameName: 'Khung Vương Quyền Bạch Kim',
    minRp: 1800,
  },
  {
    id: 'YONKO',
    titleVi: 'Tứ Hoàng',
    metalVi: 'Kim Cương',
    accentHex: '#a855f7',
    secondaryHex: '#e879f9',
    rewardTitleVi: 'Danh Hiệu: Bá Chủ Tân Thế Giới',
    rewardFrameName: 'Khung Haki Bá Vương',
    minRp: 2400,
  },
  {
    id: 'PIRATE_KING',
    titleVi: 'Vua Hải Tặc',
    metalVi: 'Huyền Thoại',
    accentHex: '#ef4444',
    secondaryHex: '#fbbf24',
    rewardTitleVi: 'Danh Hiệu: Vua Hải Tặc Tối Thượng',
    rewardFrameName: 'Khung Laugh Tale Vĩnh Cửu',
    minRp: 3000,
  },
] as const;

export const DEFAULT_RANKED_RP: Record<RankedQueueMode, number> = {
  RANKED_1V1: 0,
  TREASURE_RUSH_2V2: 0,
  RANKED_TAG_3V3: 0,
};

export interface ResolvedRankInfo {
  rp: number;
  tierId: RankedTierId;
  tierIndex: number;
  titleVi: string;
  metalVi: string;
  accentHex: string;
  secondaryHex: string;
  /** Numeric division: 6 (lowest in tier) down to 1 (highest in tier) */
  division: 6 | 5 | 4 | 3 | 2 | 1;
  divisionLabel: DivisionLabel;
  /** RP progress inside the current 100-RP division (or bonus RP at Vua Hải Tặc I) */
  rpInDivision: number;
  progressPct: number;
  isMax: boolean;
}

const TOP_LADDER_CAP = RANKED_TIERS[RANKED_TIERS.length - 1].minRp + RP_PER_TIER; // 3600

export function getRankFromRp(rp: number): ResolvedRankInfo {
  const safeRp = Math.max(0, Math.floor(Number.isFinite(rp) ? rp : 0));

  if (safeRp >= TOP_LADDER_CAP - RP_PER_DIVISION) {
    // Inside PIRATE_KING Division I (3500+)
    const topTier = RANKED_TIERS[RANKED_TIERS.length - 1];
    const bonusPoints = safeRp - (TOP_LADDER_CAP - RP_PER_DIVISION);
    return {
      rp: safeRp,
      tierId: topTier.id,
      tierIndex: RANKED_TIERS.length - 1,
      titleVi: topTier.titleVi,
      metalVi: topTier.metalVi,
      accentHex: topTier.accentHex,
      secondaryHex: topTier.secondaryHex,
      division: 1,
      divisionLabel: 'I',
      rpInDivision: bonusPoints,
      progressPct: 100,
      isMax: true,
    };
  }

  const tierIndex = Math.min(
    RANKED_TIERS.length - 1,
    Math.floor(safeRp / RP_PER_TIER)
  );
  const tier = RANKED_TIERS[tierIndex];
  const offsetInTier = safeRp - tier.minRp;
  const subStep = Math.min(DIVISIONS_PER_TIER - 1, Math.floor(offsetInTier / RP_PER_DIVISION));
  const division = (DIVISIONS_PER_TIER - subStep) as 6 | 5 | 4 | 3 | 2 | 1;
  const divisionLabel = DIVISION_LABELS[subStep];
  const rpInDivision = offsetInTier - subStep * RP_PER_DIVISION;
  const progressPct = Math.min(100, Math.max(0, Math.round((rpInDivision / RP_PER_DIVISION) * 100)));

  return {
    rp: safeRp,
    tierId: tier.id,
    tierIndex,
    titleVi: tier.titleVi,
    metalVi: tier.metalVi,
    accentHex: tier.accentHex,
    secondaryHex: tier.secondaryHex,
    division,
    divisionLabel,
    rpInDivision,
    progressPct,
    isMax: false,
  };
}

export function computeRankedRpDelta(didWin: boolean, winStreak: number): number {
  if (didWin) {
    const bonus = Math.min(15, 5 * Math.max(0, winStreak - 1));
    return 25 + bonus;
  }
  return -18;
}

export function applyRankedResult(
  currentRp: number,
  didWin: boolean,
  winStreak: number
): { newRp: number; delta: number } {
  const safeCurrent = Math.max(0, Math.floor(Number.isFinite(currentRp) ? currentRp : 0));
  const rawDelta = computeRankedRpDelta(didWin, winStreak);
  const currentRank = getRankFromRp(safeCurrent);
  const tierFloor = RANKED_TIERS[currentRank.tierIndex].minRp;

  let nextRp = safeCurrent + rawDelta;
  if (didWin) {
    nextRp = Math.max(safeCurrent, nextRp);
  } else {
    // Tier-floor shield: a loss cannot demote you below the start of your current tier!
    nextRp = Math.max(tierFloor, Math.max(0, nextRp));
  }

  return {
    newRp: nextRp,
    delta: nextRp - safeCurrent,
  };
}

export function normalizeRankedRp(
  raw: Partial<Record<RankedQueueMode, number>> | null | undefined
): Record<RankedQueueMode, number> {
  const safe = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  return {
    RANKED_1V1: safe(raw?.RANKED_1V1),
    TREASURE_RUSH_2V2: safe(raw?.TREASURE_RUSH_2V2),
    RANKED_TAG_3V3: safe(raw?.RANKED_TAG_3V3),
  };
}
