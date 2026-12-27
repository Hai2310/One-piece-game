/**
 * Shared One Piece 6-Star Hardcore Mode-Weighted Ranked Ladder System
 * Stars (★) + Star Shards (Ấn Chiến Công) + Bravery RP (Điểm Bản Lĩnh RP)
 *
 * Exact integer `rp` encoding (100% backwards-compatible with `Record<RankedQueueMode, number>`):
 * - 1 Star Shard (Ấn Chiến Công) = 100 internal points (`RP_PER_SHARD = 100`)
 * - 6 Star Shards = 1 Star ★ (`SHARDS_PER_STAR = 6`, `RP_PER_STAR = 600`)
 * - `rp % 100` (`0..99`) = Bravery RP (`Điểm Bản Lĩnh RP`) toward an automatic +1 Bonus Shard (+100 RP)!
 * - `Math.floor((rp % 600) / 100)` (`0..5`) = Current Star Shards toward the next Star ★
 * - Each Division (`VI -> V -> IV -> III -> II -> I`) requires 6 Stars (`3,600` internal points)
 * - Each Major Tier (6 divisions = 36 Stars ★) spans `21,600` internal points (`0..108,000+` across 6 Tiers)
 * - `PIRATE_KING` (Huyền Thoại) starts at `180 Stars` (`108,000 RP`) and has no divisions: every star past 180 is a
 *   Legend star, without limit. More than 100 of them make a player "Vua Thế Giới" (World King).
 * - The first 50 players of the rank board are called "Hải Thần" (Sea God); the server gives out those places.
 *
 * Mode-Weighted Star Progression:
 * - `RANKED_1V1`: +2 Shards / win -> 3 wins = 1 Star ★
 * - `RANKED_1V1_TEAM_RELAY`: +3 Shards / win -> 2 wins = 1 Star ★
 * - `TREASURE_RUSH_2V2`: +3 Shards / win -> 2 wins = 1 Star ★
 * - `RANKED_3V3`: +6 Shards / win -> 1 win = 1 Star ★
 */

import {
  PIRATE_KING_MIN_BOUNTY_EXCLUSIVE,
  PIRATE_KING_MIN_BOUNTY_THRESHOLD,
  YONKO_MIN_BOUNTY_EXCLUSIVE,
  YONKO_MIN_BOUNTY_THRESHOLD,
} from './combatConstants.ts';

export type RankedQueueMode =
  | 'RANKED_1V1'
  | 'RANKED_1V1_TEAM_RELAY'
  | 'TREASURE_RUSH_2V2'
  | 'RANKED_3V3';

export const RANKED_YONKO_MIN_BOUNTY_EXCLUSIVE = YONKO_MIN_BOUNTY_EXCLUSIVE; // 3_000_000_000
export const RANKED_YONKO_MIN_BOUNTY_THRESHOLD = YONKO_MIN_BOUNTY_THRESHOLD; // 3_000_000_001
export const RANKED_PIRATE_KING_MIN_BOUNTY_EXCLUSIVE = PIRATE_KING_MIN_BOUNTY_EXCLUSIVE; // 6_000_000_000
export const RANKED_PIRATE_KING_MIN_BOUNTY_THRESHOLD = PIRATE_KING_MIN_BOUNTY_THRESHOLD; // 6_000_000_001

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
  seasonRewardDiamonds: number;
  seasonRewardGold: number;
}

export interface RankStarMilestone {
  id: string;
  starsRequired: number;
  rpRequired: number;
  titleVi: string;
  rewardDiamonds: number;
  rewardGold: number;
  badgeVi: string;
  accentHex: string;
}

export const DIVISION_LABELS = ['VI', 'V', 'IV', 'III', 'II', 'I'] as const;
export type DivisionLabel = (typeof DIVISION_LABELS)[number];

export const SHARDS_PER_STAR = 6; // 6 Ấn Chiến Công = 1 Sao ★
export const RP_PER_SHARD = 100;
export const RP_PER_STAR = SHARDS_PER_STAR * RP_PER_SHARD; // 600
export const STARS_PER_DIVISION = 6;
export const BRAVERY_RP_MAX = 100; // 100 Điểm Bản Lĩnh RP = +1 Ấn Chiến Công (+100 RP)
export const BRAVERY_SHIELD_COST = 60; // >= 60 Điểm Bản Lĩnh RP bật Khiên Bảo Hộ chặn mất Ấn/Sao khi thua!
export const RP_PER_DIVISION = RP_PER_STAR * STARS_PER_DIVISION; // 3600 (6 Sao / tiểu bậc)
export const DIVISIONS_PER_TIER = 6;
export const RP_PER_TIER = RP_PER_DIVISION * DIVISIONS_PER_TIER; // 21600 (36 Sao / đại bậc)

/** Huyền Thoại bắt đầu ở 180 sao; mọi sao sau đó là Sao Huyền Thoại, không giới hạn. */
export const LEGEND_START_STARS = 180;
export const LEGEND_START_RP = LEGEND_START_STARS * RP_PER_STAR; // 108,000
/** Trên số Sao Huyền Thoại này là "Vua Thế Giới". */
export const WORLD_KING_ABOVE_STARS = 100;
/** Legend stars at which its emblem takes on the next look (there are no divisions to do that). */
export const LEGEND_LOOK_STARS = [0, 5, 15, 30, 50, 75] as const;
/** Emblem looks: 5 tiers x 6 divisions, 6 for Legend, and Vua Thế Giới as the last one. */
export const WORLD_KING_LOOK = 36;
export const RANK_LOOK_COUNT = WORLD_KING_LOOK + 1;

/** The first 50 of the rank board are "Hải Thần"... */
export const TOP_RANK_SIZE = 50;
/** ...from this many stars in total. This is the only place that sets the entry bar (6 = Đồng V). */
export const TOP_RANK_MIN_STARS = 6;

export const MODE_WINS_PER_STAR: Record<RankedQueueMode, number> = {
  RANKED_1V1: 3,
  RANKED_1V1_TEAM_RELAY: 2,
  TREASURE_RUSH_2V2: 2,
  RANKED_3V3: 1,
};

export const WIN_SHARDS_BY_MODE: Record<RankedQueueMode, number> = {
  RANKED_1V1: 2, // 2/6 Ấn -> Đúng 3 trận thắng = 1 Sao ★
  RANKED_1V1_TEAM_RELAY: 3, // 3/6 Ấn -> Đúng 2 trận thắng = 1 Sao ★
  TREASURE_RUSH_2V2: 3, // 3/6 Ấn -> Đúng 2 trận thắng = 1 Sao ★
  RANKED_3V3: 6, // 6/6 Ấn -> Đúng 1 trận thắng = 1 Sao ★
};

export const MODE_STAR_INCREMENT: Record<RankedQueueMode, number> = {
  RANKED_1V1: 2,
  RANKED_1V1_TEAM_RELAY: 3,
  TREASURE_RUSH_2V2: 3,
  RANKED_3V3: 6,
};

export const LOSS_SHARDS_BY_MODE: Record<RankedQueueMode, number> = {
  RANKED_1V1: 2,
  RANKED_1V1_TEAM_RELAY: 3,
  TREASURE_RUSH_2V2: 3,
  RANKED_3V3: 5,
};

export const WIN_BASE_BRAVERY_RP = 12;
export const WIN_STREAK_STEP_RP = 4;
export const WIN_STREAK_MAX_BONUS_RP = 20;
export const MVP_BONUS_BRAVERY_RP = 8;
export const S_GRADE_DAMAGE_THRESHOLD = 1800;
export const S_GRADE_BONUS_BRAVERY_RP = 6;

export const RANKED_TIERS: readonly RankedTierDef[] = [
  {
    id: 'EAST_BLUE',
    titleVi: 'Tân Binh Biển Đông',
    metalVi: 'Đồng',
    accentHex: '#b45309',
    secondaryHex: '#fbbf24',
    rewardTitleVi: 'Danh Hiệu: Thủy Thủ Mới Nổi',
    rewardFrameName: 'Khung Truy Nã Đồng',
    minRp: 0,
    seasonRewardDiamonds: 10,
    seasonRewardGold: 2_000,
  },
  {
    id: 'GRAND_LINE',
    titleVi: 'Hải Tặc Grand Line',
    metalVi: 'Bạc',
    accentHex: '#94a3b8',
    secondaryHex: '#f1f5f9',
    rewardTitleVi: 'Danh Hiệu: Chinh Phục Log Pose',
    rewardFrameName: 'Khung Hải Trình Bạc',
    minRp: 21_600,
    seasonRewardDiamonds: 20,
    seasonRewardGold: 5_000,
  },
  {
    id: 'SUPERNOVA',
    titleVi: 'Siêu Tân Tinh',
    metalVi: 'Vàng',
    accentHex: '#eab308',
    secondaryHex: '#fef08a',
    rewardTitleVi: 'Danh Hiệu: Thế Hệ Tồi Tệ Nhất',
    rewardFrameName: 'Khung Truy Nã Hoàng Kim',
    minRp: 43_200,
    seasonRewardDiamonds: 40,
    seasonRewardGold: 10_000,
  },
  {
    id: 'WARLORD',
    titleVi: 'Thất Vũ Hải',
    metalVi: 'Bạch Kim',
    accentHex: '#06b6d4',
    secondaryHex: '#a5f3fc',
    rewardTitleVi: 'Danh Hiệu: Thất Vũ Hải Hoàng Gia',
    rewardFrameName: 'Khung Vương Quyền Bạch Kim',
    minRp: 64_800,
    seasonRewardDiamonds: 70,
    seasonRewardGold: 18_000,
  },
  {
    id: 'YONKO',
    titleVi: 'Tứ Hoàng',
    metalVi: 'Kim Cương',
    accentHex: '#a855f7',
    secondaryHex: '#f0abfc',
    rewardTitleVi: 'Danh Hiệu: Bá Chủ Tân Thế Giới',
    rewardFrameName: 'Khung Haki Bá Vương',
    minRp: 86_400,
    seasonRewardDiamonds: 110,
    seasonRewardGold: 30_000,
  },
  {
    id: 'PIRATE_KING',
    titleVi: 'Vua Hải Tặc',
    metalVi: 'Huyền Thoại',
    accentHex: '#ef4444',
    secondaryHex: '#fde047',
    rewardTitleVi: 'Danh Hiệu: Vua Hải Tặc Tối Thượng',
    rewardFrameName: 'Khung Huyền Thoại Laugh Tale',
    minRp: 108_000,
    seasonRewardDiamonds: 160,
    seasonRewardGold: 50_000,
  },
] as const;

export const RANK_STAR_MILESTONES: readonly RankStarMilestone[] = [
  {
    id: 'star_ms_6',
    starsRequired: 6,
    rpRequired: 6 * RP_PER_STAR,
    titleVi: 'Vượt Tiểu Bậc Đầu Tiên (6★)',
    rewardDiamonds: 30,
    rewardGold: 2_500,
    badgeVi: 'Tân Tinh Ra Khơi',
    accentHex: '#f59e0b',
  },
  {
    id: 'star_ms_18',
    starsRequired: 18,
    rpRequired: 18 * RP_PER_STAR,
    titleVi: 'Chiến Binh Nửa Chặng Biển Đông (18★)',
    rewardDiamonds: 60,
    rewardGold: 6_000,
    badgeVi: 'Thủy Thủ Tinh Nhuệ',
    accentHex: '#fbbf24',
  },
  {
    id: 'star_ms_36',
    starsRequired: 36,
    rpRequired: 36 * RP_PER_STAR,
    titleVi: 'Đột Phá Hải Tặc Grand Line (36★)',
    rewardDiamonds: 100,
    rewardGold: 11_000,
    badgeVi: 'Chinh Phục Log Pose',
    accentHex: '#94a3b8',
  },
  {
    id: 'star_ms_72',
    starsRequired: 72,
    rpRequired: 72 * RP_PER_STAR,
    titleVi: 'Thăng Cấp Siêu Tân Tinh (72★)',
    rewardDiamonds: 200,
    rewardGold: 25_000,
    badgeVi: 'Thế Hệ Tồi Tệ Nhất',
    accentHex: '#eab308',
  },
  {
    id: 'star_ms_108',
    starsRequired: 108,
    rpRequired: 108 * RP_PER_STAR,
    titleVi: 'Danh Chấn Thất Vũ Hải (108★)',
    rewardDiamonds: 320,
    rewardGold: 48_000,
    badgeVi: 'Thất Vũ Hải Hoàng Gia',
    accentHex: '#06b6d4',
  },
  {
    id: 'star_ms_144',
    starsRequired: 144,
    rpRequired: 144 * RP_PER_STAR,
    titleVi: 'Uy Chấn Tứ Hoàng Tân Thế Giới (144★)',
    rewardDiamonds: 500,
    rewardGold: 85_000,
    badgeVi: 'Bá Chủ Haki Bá Vương',
    accentHex: '#a855f7',
  },
  {
    id: 'star_ms_180',
    starsRequired: 180,
    rpRequired: 180 * RP_PER_STAR,
    titleVi: 'Đăng Quang Vua Hải Tặc (180★)',
    rewardDiamonds: 900,
    rewardGold: 160_000,
    badgeVi: 'Huyền Thoại Laugh Tale',
    accentHex: '#ef4444',
  },
] as const;

export const DEFAULT_RANKED_RP: Record<RankedQueueMode, number> = {
  RANKED_1V1: 0,
  RANKED_1V1_TEAM_RELAY: 0,
  TREASURE_RUSH_2V2: 0,
  RANKED_3V3: 0,
};

export interface ResolvedRankInfo {
  rp: number;
  tierId: RankedTierId;
  tierIndex: number;
  titleVi: string;
  metalVi: string;
  accentHex: string;
  secondaryHex: string;
  /** Numeric division: 6 (lowest in tier) down to 1 (highest in tier); always 1 in Legend, which has no divisions */
  division: 6 | 5 | 4 | 3 | 2 | 1;
  divisionLabel: DivisionLabel;
  /** Internal points inside the current 3,600-pt division (in Legend: points past its start) */
  rpInDivision: number;
  /** Way through the division; in Legend the way to Vua Thế Giới */
  progressPct: number;
  /** True in Legend: no next tier, stars without limit */
  isMax: boolean;
  /** Earned stars in current division (0..5); in Legend every star past 180 */
  stars: number;
  /** Stars required per division (6) */
  maxStars: number;
  /** Stars past 180, 0 before Legend */
  legendStars: number;
  /** More than 100 Legend stars */
  isWorldKing: boolean;
  /** Emblem look, 0..36: tier x 6 + step (0 = division VI, plain ... 5 = division I, richest), 36 = Vua Thế Giới */
  look: number;
  /** Total cumulative stars earned across the entire ladder (`Math.floor(safeRp / RP_PER_STAR)`) */
  totalStars: number;
  /** Current Star Shards (Ấn Chiến Công: `0..5`) toward the next Star ★ */
  starShards: number;
  /** Shards required to forge 1 Star ★ (`6`) */
  shardsPerStar: number;
  /** Bravery RP (Điểm Bản Lĩnh RP: 0..99) toward an automatic +1 Bonus Shard */
  braveryRp: number;
  /** Bravery RP threshold to trigger +1 Bonus Shard (100) */
  braveryRpMax: number;
  /** True when braveryRp >= 60 (Bravery Shield protects against Shard/Star loss on defeat) */
  shieldReady: boolean;
}

/** Emblem look inside Legend for a number of Legend stars. */
function legendLook(legendStars: number): number {
  if (legendStars > WORLD_KING_ABOVE_STARS) return WORLD_KING_LOOK;
  let step = 0;
  while (step + 1 < LEGEND_LOOK_STARS.length && legendStars >= LEGEND_LOOK_STARS[step + 1]) step++;
  return (RANKED_TIERS.length - 1) * DIVISIONS_PER_TIER + step;
}

export function normalizeRankedQueueMode(mode?: RankedQueueMode | string): RankedQueueMode {
  if (
    mode === 'RANKED_1V1_TEAM_RELAY' ||
    mode === '1V1_RELAY_3V3' ||
    mode === '1V1_TEAM_RELAY' ||
    mode === 'TEAM_RELAY_1V1'
  ) {
    return 'RANKED_1V1_TEAM_RELAY';
  }
  if (mode === 'RANKED_3V3' || mode === 'RANKED_TAG_3V3' || mode === '3V3') {
    return 'RANKED_3V3';
  }
  if (mode === 'TREASURE_RUSH_2V2') {
    return 'TREASURE_RUSH_2V2';
  }
  return 'RANKED_1V1';
}

function resolveSafeQueueMode(mode?: RankedQueueMode | string): RankedQueueMode {
  return normalizeRankedQueueMode(mode);
}

export function getRankFromRp(rp: number): ResolvedRankInfo {
  const safeRp = Math.max(0, Math.floor(Number.isFinite(rp) ? rp : 0));
  const totalStars = Math.floor(safeRp / RP_PER_STAR);
  const starShards = Math.floor((safeRp % RP_PER_STAR) / RP_PER_SHARD);
  const braveryRp = safeRp % RP_PER_SHARD;
  const shieldReady = braveryRp >= BRAVERY_SHIELD_COST;

  if (safeRp >= LEGEND_START_RP) {
    const topTier = RANKED_TIERS[RANKED_TIERS.length - 1];
    const legendStars = totalStars - LEGEND_START_STARS;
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
      rpInDivision: safeRp - LEGEND_START_RP,
      progressPct: Math.min(100, Math.floor((legendStars / (WORLD_KING_ABOVE_STARS + 1)) * 100)),
      isMax: true,
      stars: legendStars,
      maxStars: STARS_PER_DIVISION,
      legendStars,
      isWorldKing: legendStars > WORLD_KING_ABOVE_STARS,
      look: legendLook(legendStars),
      totalStars,
      starShards,
      shardsPerStar: SHARDS_PER_STAR,
      braveryRp,
      braveryRpMax: BRAVERY_RP_MAX,
      shieldReady,
    };
  }

  const tierIndex = Math.floor(safeRp / RP_PER_TIER);
  const tier = RANKED_TIERS[tierIndex];
  const offsetInTier = safeRp - tier.minRp;
  const subStep = Math.min(DIVISIONS_PER_TIER - 1, Math.floor(offsetInTier / RP_PER_DIVISION));
  const division = (DIVISIONS_PER_TIER - subStep) as 6 | 5 | 4 | 3 | 2 | 1;
  const divisionLabel = DIVISION_LABELS[subStep];
  const rpInDivision = offsetInTier - subStep * RP_PER_DIVISION;
  const stars = Math.min(STARS_PER_DIVISION, Math.floor(rpInDivision / RP_PER_STAR));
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
    stars,
    maxStars: STARS_PER_DIVISION,
    legendStars: 0,
    isWorldKing: false,
    look: tierIndex * DIVISIONS_PER_TIER + subStep,
    totalStars,
    starShards,
    shardsPerStar: SHARDS_PER_STAR,
    braveryRp,
    braveryRpMax: BRAVERY_RP_MAX,
    shieldReady,
  };
}

// ==================== RANK NAMES ====================

export type RankLang = 'vi' | 'en';

const RANKED_TIER_METAL_EN: Record<RankedTierId, string> = {
  EAST_BLUE: 'Bronze',
  GRAND_LINE: 'Silver',
  SUPERNOVA: 'Gold',
  WARLORD: 'Platinum',
  YONKO: 'Diamond',
  PIRATE_KING: 'Legend',
};

export const WORLD_KING_NAME: Record<RankLang, string> = { vi: 'Vua Thế Giới', en: 'World King' };
/** Name of the first 50 players of the rank board. */
export const TOP_RANK_NAME: Record<RankLang, string> = { vi: 'Hải Thần', en: 'Sea God' };
export const TOP_RANK_FULL_NAME: Record<RankLang, string> = {
  vi: 'Hải Thần Chí Tôn',
  en: 'Sea God',
};

/** "Đồng" / "Bronze": the tier without its division. */
export function getRankMetal(tierIndex: number, lang: RankLang = 'vi'): string {
  const tier = RANKED_TIERS[tierIndex] ?? RANKED_TIERS[0];
  return lang === 'en' ? RANKED_TIER_METAL_EN[tier.id] : tier.metalVi;
}

/**
 * The big name under an emblem: "Đồng I" / "Bronze I", "Huyền Thoại" / "Legend", "Vua Thế Giới" / "World King".
 * Takes anything that carries `look`: getRankFromRp(), computeRankedProgress(), or a board row.
 */
export function getRankName(rank: { look: number }, lang: RankLang = 'vi'): string {
  const look = Math.max(0, Math.min(WORLD_KING_LOOK, Math.floor(Number(rank.look) || 0)));
  if (look === WORLD_KING_LOOK) return WORLD_KING_NAME[lang];
  const tierIndex = Math.floor(look / DIVISIONS_PER_TIER);
  const metal = getRankMetal(tierIndex, lang);
  return tierIndex === RANKED_TIERS.length - 1
    ? metal
    : `${metal} ${DIVISION_LABELS[look % DIVISIONS_PER_TIER]}`;
}

/** Shortcut for places that only hold RP. */
export function getRankNameFromRp(rp: number, lang: RankLang = 'vi'): string {
  return getRankName(getRankFromRp(rp), lang);
}

/** "3/6★" in a division, "12★" in Legend. */
export function getRankStarsText(rank: { isMax: boolean; stars: number; maxStars: number }): string {
  return rank.isMax ? `${rank.stars}★` : `${rank.stars}/${rank.maxStars}★`;
}

/** True for a place among the first 50. The server only hands out places to players who may hold one. */
export function isTopRankPlace(place: unknown): place is number {
  return Number.isInteger(place) && (place as number) >= 1 && (place as number) <= TOP_RANK_SIZE;
}

/** The place out of the `topRank` field of a profile, a summary or a friend card; null without one. */
export function readTopPlace(topRank: unknown): number | null {
  const place = (topRank as { place?: unknown } | null | undefined)?.place;
  return isTopRankPlace(place) ? place : null;
}

/**
 * Ranked points out of what a profile, a friend card or a seat carries: one number, or the map per queue. With a
 * queue: the points there, without one: those of the best queue. Null when nothing is known (bots, old packets),
 * so that nobody is shown with an invented rank.
 */
export function readRankedRp(raw: unknown, mode?: RankedQueueMode): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : null;
  if (!raw || typeof raw !== 'object') return null;
  const map = normalizeRankedRp(raw as Partial<Record<RankedQueueMode, number>>);
  return mode ? map[mode] : Math.max(...Object.values(map));
}

/** "Hải Thần #3" / "Sea God #3". */
export function getTopRankName(place: number, lang: RankLang = 'vi'): string {
  return `${TOP_RANK_NAME[lang]} #${place}`;
}

export interface RankedMatchOutcomeOptions {
  didWin: boolean;
  winStreak: number;
  isMvp?: boolean;
  damageDealt?: number;
  mode?: RankedQueueMode;
  lossMitigationFactor?: number;
}

export interface RankedMatchOutcome {
  oldRp: number;
  newRp: number;
  /** Net internal point change (`newRp - oldRp`) */
  delta: number;
  didWin: boolean;
  mode: RankedQueueMode;
  /** Total ladder stars gained or lost in this match */
  starsDelta: number;
  /** Net Star Shards (Ấn Chiến Công) gained or lost in this match */
  shardsDelta: number;
  /** Base shards earned from match mode victory (2 for 1v1, 3 for 2v2, 6 for 3v3; 0 on loss) */
  earnedShards: number;
  oldShards: number;
  newShards: number;
  /** Full stars earned directly from mode shards (+1 on 3v3 victory, 0 on 1v1/2v2 or defeat) */
  baseWinStars: number;
  /** Extra stars triggered when Bravery RP overflowed 100+ and completed a Star */
  bonusStarsFromRp: number;
  /** True when Bravery RP reached 100+ and auto-converted into +1 Bonus Shard/Star */
  rpOverflowBonusStar: boolean;
  /** Bravery RP earned from match performance before overflow (12..46 on win, 0 on loss) */
  earnedBraveryRp: number;
  braveryBreakdown: {
    baseRp: number;
    streakBonusRp: number;
    mvpBonusRp: number;
    sGradeBonusRp: number;
  };
  oldBraveryRp: number;
  newBraveryRp: number;
  /** True when Bravery Shield (`oldBraveryRp >= 60`) absorbed a defeat (-60 Bravery RP, 0 Shards/Stars lost!) */
  braveryShieldUsed: boolean;
  /** True when Tier-Floor protection prevented falling below `tier.minRp` */
  tierFloorProtected: boolean;
  /** True when the player reached a new division, tier or Legend look */
  promoted: boolean;
  beforeRank: ResolvedRankInfo;
  afterRank: ResolvedRankInfo;
}

export function computeRankedRpDelta(
  didWin: boolean,
  winStreak: number,
  isMvp = false,
  damageDealt = 0,
  mode: RankedQueueMode = 'RANKED_1V1'
): number {
  const safeMode = resolveSafeQueueMode(mode);
  if (didWin) {
    const safeStreak = Math.max(0, Math.floor(Number.isFinite(winStreak) ? winStreak : 0));
    const streakBonus = Math.min(
      WIN_STREAK_MAX_BONUS_RP,
      WIN_STREAK_STEP_RP * Math.max(0, safeStreak - 1)
    );
    const mvpBonus = isMvp ? MVP_BONUS_BRAVERY_RP : 0;
    const sGradeBonus = damageDealt >= S_GRADE_DAMAGE_THRESHOLD ? S_GRADE_BONUS_BRAVERY_RP : 0;
    return (
      WIN_SHARDS_BY_MODE[safeMode] * RP_PER_SHARD +
      WIN_BASE_BRAVERY_RP +
      streakBonus +
      mvpBonus +
      sGradeBonus
    );
  }
  return -(LOSS_SHARDS_BY_MODE[safeMode] * RP_PER_SHARD);
}

export function applyRankedMatchOutcome(
  currentRp: number,
  opts: RankedMatchOutcomeOptions
): RankedMatchOutcome {
  const mode = resolveSafeQueueMode(opts.mode);
  const safeCurrent = Math.max(0, Math.floor(Number.isFinite(currentRp) ? currentRp : 0));
  const beforeRank = getRankFromRp(safeCurrent);
  const oldBraveryRp = beforeRank.braveryRp;
  const oldShards = beforeRank.starShards;
  const oldTotalStars = beforeRank.totalStars;
  const oldTotalShards = Math.floor(safeCurrent / RP_PER_SHARD);
  const tierFloor = RANKED_TIERS[beforeRank.tierIndex].minRp;

  if (opts.didWin) {
    const safeStreak = Math.max(0, Math.floor(Number.isFinite(opts.winStreak) ? opts.winStreak : 0));
    const baseRp = WIN_BASE_BRAVERY_RP;
    const streakBonusRp = Math.min(
      WIN_STREAK_MAX_BONUS_RP,
      WIN_STREAK_STEP_RP * Math.max(0, safeStreak - 1)
    );
    const mvpBonusRp = opts.isMvp ? MVP_BONUS_BRAVERY_RP : 0;
    const safeDamage = Number.isFinite(opts.damageDealt) ? (opts.damageDealt as number) : 0;
    const sGradeBonusRp = safeDamage >= S_GRADE_DAMAGE_THRESHOLD ? S_GRADE_BONUS_BRAVERY_RP : 0;

    const earnedShards = WIN_SHARDS_BY_MODE[mode];
    const earnedBraveryRp = baseRp + streakBonusRp + mvpBonusRp + sGradeBonusRp;
    const bonusShardsFromRp = Math.floor((oldBraveryRp + earnedBraveryRp) / BRAVERY_RP_MAX);

    const nextRp = Math.max(
      safeCurrent,
      safeCurrent + earnedShards * RP_PER_SHARD + earnedBraveryRp
    );
    const afterRank = getRankFromRp(nextRp);
    const newTotalStars = afterRank.totalStars;
    const newTotalShards = Math.floor(nextRp / RP_PER_SHARD);
    const starsWithoutBraveryOverflow = Math.floor(
      (safeCurrent - oldBraveryRp + earnedShards * RP_PER_SHARD) / RP_PER_STAR
    );
    const bonusStarsFromRp = Math.max(0, newTotalStars - starsWithoutBraveryOverflow);

    const promoted = afterRank.look > beforeRank.look;

    return {
      oldRp: safeCurrent,
      newRp: nextRp,
      delta: nextRp - safeCurrent,
      didWin: true,
      mode,
      starsDelta: newTotalStars - oldTotalStars,
      shardsDelta: newTotalShards - oldTotalShards,
      earnedShards,
      oldShards,
      newShards: afterRank.starShards,
      baseWinStars: Math.floor(earnedShards / SHARDS_PER_STAR),
      bonusStarsFromRp,
      rpOverflowBonusStar: bonusShardsFromRp > 0,
      earnedBraveryRp,
      braveryBreakdown: {
        baseRp,
        streakBonusRp,
        mvpBonusRp,
        sGradeBonusRp,
      },
      oldBraveryRp,
      newBraveryRp: afterRank.braveryRp,
      braveryShieldUsed: false,
      tierFloorProtected: false,
      promoted,
      beforeRank,
      afterRank,
    };
  }

  // Defeat handling:
  // 1) Bravery Shield (`oldBraveryRp >= 60` and `safeCurrent > tierFloor`): consumes -60 Bravery RP, 0 Shards/Stars lost!
  // 2) EAST_BLUE (`tierIndex === 0`): newbie protection — lose at most 1 Shard (100 RP), never below 0.
  // 3) GRAND_LINE and above: deduct `LOSS_SHARDS_BY_MODE[mode] * RP_PER_SHARD`, clamped to `tierFloor`.
  let nextRp: number;
  let braveryShieldUsed = false;
  let tierFloorProtected = false;

  const mitigation =
    typeof opts.lossMitigationFactor === 'number' && Number.isFinite(opts.lossMitigationFactor)
      ? Math.max(0, Math.min(1, opts.lossMitigationFactor))
      : 1;

  if (oldBraveryRp >= BRAVERY_SHIELD_COST && safeCurrent > tierFloor) {
    braveryShieldUsed = true;
    nextRp = Math.max(tierFloor, Math.max(0, safeCurrent - BRAVERY_SHIELD_COST));
  } else if (beforeRank.tierIndex === 0) {
    const rawLossRp = safeCurrent - Math.round(RP_PER_SHARD * mitigation);
    if (rawLossRp < 0) {
      tierFloorProtected = true;
    }
    nextRp = Math.max(0, rawLossRp);
  } else {
    const rawLossRp =
      safeCurrent - Math.round(LOSS_SHARDS_BY_MODE[mode] * RP_PER_SHARD * mitigation);
    if (rawLossRp < tierFloor) {
      tierFloorProtected = true;
    }
    nextRp = Math.max(tierFloor, Math.max(0, rawLossRp));
  }

  const afterRank = getRankFromRp(nextRp);
  const newTotalStars = afterRank.totalStars;
  const newTotalShards = Math.floor(nextRp / RP_PER_SHARD);

  return {
    oldRp: safeCurrent,
    newRp: nextRp,
    delta: nextRp - safeCurrent,
    didWin: false,
    mode,
    starsDelta: newTotalStars - oldTotalStars,
    shardsDelta: newTotalShards - oldTotalShards,
    earnedShards: 0,
    oldShards,
    newShards: afterRank.starShards,
    baseWinStars: 0,
    bonusStarsFromRp: 0,
    rpOverflowBonusStar: false,
    earnedBraveryRp: 0,
    braveryBreakdown: {
      baseRp: 0,
      streakBonusRp: 0,
      mvpBonusRp: 0,
      sGradeBonusRp: 0,
    },
    oldBraveryRp,
    newBraveryRp: afterRank.braveryRp,
    braveryShieldUsed,
    tierFloorProtected,
    promoted: false,
    beforeRank,
    afterRank,
  };
}

export function applyRankedResult(
  currentRp: number,
  didWin: boolean,
  winStreak: number,
  mode: RankedQueueMode = 'RANKED_1V1'
): { newRp: number; delta: number } {
  const outcome = applyRankedMatchOutcome(currentRp, { didWin, winStreak, mode });
  return {
    newRp: outcome.newRp,
    delta: outcome.delta,
  };
}

export function normalizeRankedRp(
  saved: Partial<Record<RankedQueueMode | 'RANKED_TAG_3V3', number>> | number | null | undefined
): Record<RankedQueueMode, number> {
  // The oldest accounts saved one number, which was their 1v1 rank.
  const raw = typeof saved === 'number' ? { RANKED_1V1: saved } : saved;
  const safe = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  const legacyRec = raw as Record<string, unknown> | null | undefined;
  return {
    RANKED_1V1: safe(raw?.RANKED_1V1),
    RANKED_1V1_TEAM_RELAY: safe(raw?.RANKED_1V1_TEAM_RELAY),
    TREASURE_RUSH_2V2: safe(raw?.TREASURE_RUSH_2V2),
    RANKED_3V3: Math.max(safe(raw?.RANKED_3V3), safe(legacyRec?.RANKED_TAG_3V3)),
  };
}

export function normalizeShardsMap(
  raw: Partial<Record<RankedQueueMode | 'RANKED_TAG_3V3', number>> | null | undefined
): Record<RankedQueueMode, number> {
  const safe = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  const legacyRec = raw as Record<string, unknown> | null | undefined;
  return {
    RANKED_1V1: safe(raw?.RANKED_1V1),
    RANKED_1V1_TEAM_RELAY: safe(raw?.RANKED_1V1_TEAM_RELAY),
    TREASURE_RUSH_2V2: safe(raw?.TREASURE_RUSH_2V2),
    RANKED_3V3: Math.max(safe(raw?.RANKED_3V3), safe(legacyRec?.RANKED_TAG_3V3)),
  };
}

// ==================== > 3 BILLION BERI YONKO GATE & RANK-UP BOUNTY BURSTS ====================

export type RankedProgressTierId = RankedTierId | 'COMMANDER';

export interface RankedProgressTierMeta {
  id: RankedProgressTierId;
  titleVi: string;
  titleEn: string;
  metalVi: string;
  accentHex: string;
  secondaryHex: string;
  rewardTitleVi: string;
  rewardFrameName: string;
  minRp: number;
  seasonRewardDiamonds: number;
  seasonRewardGold: number;
}

const RANKED_TIER_TITLE_EN: Record<RankedTierId, string> = {
  EAST_BLUE: 'East Blue Rookie',
  GRAND_LINE: 'Grand Line Pirate',
  SUPERNOVA: 'Worst Generation Supernova',
  WARLORD: 'Warlord of the Sea',
  YONKO: 'Emperor of the Sea (Yonko)',
  PIRATE_KING: 'Pirate King',
};

export function getRankedTierTitle(
  tierId: RankedProgressTierId | string,
  lang: 'vi' | 'en' = 'vi'
): string {
  if (tierId === 'COMMANDER') {
    return lang === 'en' ? YONKO_GATE_COMMANDER_TIER.titleEn : YONKO_GATE_COMMANDER_TIER.titleVi;
  }
  const found = RANKED_TIERS.find((t) => t.id === tierId);
  if (found) {
    return lang === 'en' ? RANKED_TIER_TITLE_EN[found.id] : found.titleVi;
  }
  return lang === 'en' ? RANKED_TIER_TITLE_EN.EAST_BLUE : RANKED_TIERS[0].titleVi;
}

export const YONKO_GATE_COMMANDER_TIER: RankedProgressTierMeta = {
  id: 'COMMANDER',
  titleVi: 'Ngũ Hoàng Tân Thế Giới',
  titleEn: 'Fifth Emperor',
  metalVi: 'Bạch Kim Tối Cao',
  accentHex: '#f97316',
  secondaryHex: '#fdba74',
  rewardTitleVi: 'Danh Hiệu: Ngũ Hoàng (Cần > 3 Tỷ ฿ để lên Tứ Hoàng)',
  rewardFrameName: 'Khung Vương Quyền Bạch Kim',
  minRp: 64_800,
  seasonRewardDiamonds: 70,
  seasonRewardGold: 18_000,
};

export interface RankedProgressState extends Omit<ResolvedRankInfo, 'tierId'> {
  tierId: RankedProgressTierId;
  /** Safe 6-tier emblem ID (`'WARLORD'` while gated at `'COMMANDER'`) for emblem/lore lookups */
  emblemTierId: RankedTierId;
  tier: RankedProgressTierMeta;
  /** 0 = highest division (I), 5 = lowest division (VI) */
  divisionIndex: number;
  /** True when RP qualifies for YONKO / PIRATE_KING, but bountyElo <= 3,000,000,000 ฿ */
  yonkoBountyGateBlocked: boolean;
  /** Remaining Beri strictly needed to exceed 3,000,000,000 ฿ (`>= 3,000,000,001 ฿`) */
  yonkoBountyNeeded: number;
  /** True when RP qualifies for PIRATE_KING, bounty > 3B ฿, but bountyElo <= 6,000,000,000 ฿ */
  pirateKingBountyGateBlocked?: boolean;
  /** Remaining Beri strictly needed to exceed 6,000,000,000 ฿ (`>= 6,000,000,001 ฿`) */
  pirateKingBountyNeeded?: number;
  /** Underlying uncapped RP tier before checking the > 3B Yonko & > 6B Pirate King gates */
  uncappedTierId: RankedTierId;
}

/**
 * Resolves full Ranked Progress state with optional `> 3,000,000,000 ฿` Yonko Gate
 * and `> 6,000,000,000 ฿` Pirate King Gate:
 * - When `bountyElo` is omitted (`undefined`), behaves 100% backwards-compatibly from pure `rp`.
 * - When `bountyElo <= 3_000_000_000` and raw RP would enter `YONKO` or `PIRATE_KING`, caps displayed
 *   tier at `COMMANDER` (`Ngũ Hoàng Tân Thế Giới`, `divisionIndex: 0`) and flags `yonkoBountyGateBlocked: true`.
 * - When `raw.tierId === 'PIRATE_KING'` and `3_000_000_001 <= bountyElo <= 6_000_000_000`, caps displayed
 *   tier at `YONKO I` (`6★/6★`) and flags `pirateKingBountyGateBlocked: true` with `pirateKingBountyNeeded`.
 */
export function computeRankedProgress(
  rp: number,
  bountyElo?: number
): RankedProgressState {
  const raw = getRankFromRp(rp);
  const rawTierDef = RANKED_TIERS[raw.tierIndex] ?? RANKED_TIERS[0];

  const isRawYonkoOrAbove = raw.tierId === 'YONKO' || raw.tierId === 'PIRATE_KING';
  const hasBountyArg = bountyElo !== undefined && Number.isFinite(bountyElo);
  const safeBounty = hasBountyArg ? Math.max(0, Math.floor(bountyElo as number)) : undefined;

  if (
    safeBounty !== undefined &&
    isRawYonkoOrAbove &&
    safeBounty <= YONKO_MIN_BOUNTY_EXCLUSIVE
  ) {
    const yonkoBountyNeeded = Math.max(0, YONKO_MIN_BOUNTY_THRESHOLD - safeBounty);
    return {
      ...raw,
      tierId: 'COMMANDER',
      emblemTierId: 'WARLORD',
      tierIndex: 3,
      titleVi: YONKO_GATE_COMMANDER_TIER.titleVi,
      metalVi: YONKO_GATE_COMMANDER_TIER.metalVi,
      accentHex: YONKO_GATE_COMMANDER_TIER.accentHex,
      secondaryHex: YONKO_GATE_COMMANDER_TIER.secondaryHex,
      division: 1,
      divisionLabel: 'I',
      divisionIndex: 0,
      stars: STARS_PER_DIVISION,
      maxStars: STARS_PER_DIVISION,
      legendStars: 0,
      isWorldKing: false,
      look: 3 * DIVISIONS_PER_TIER + 5,
      progressPct: 100,
      isMax: false,
      tier: YONKO_GATE_COMMANDER_TIER,
      yonkoBountyGateBlocked: true,
      yonkoBountyNeeded,
      pirateKingBountyGateBlocked: false,
      pirateKingBountyNeeded: 0,
      uncappedTierId: raw.tierId,
    };
  }

  if (
    safeBounty !== undefined &&
    raw.tierId === 'PIRATE_KING' &&
    safeBounty > YONKO_MIN_BOUNTY_EXCLUSIVE &&
    safeBounty <= PIRATE_KING_MIN_BOUNTY_EXCLUSIVE
  ) {
    const yonkoTierDef = RANKED_TIERS[4]; // YONKO
    const yonkoTierMeta: RankedProgressTierMeta = {
      ...yonkoTierDef,
      titleEn: RANKED_TIER_TITLE_EN.YONKO,
    };
    const pirateKingBountyNeeded = Math.max(
      0,
      PIRATE_KING_MIN_BOUNTY_THRESHOLD - safeBounty
    );
    return {
      ...raw,
      tierId: 'YONKO',
      emblemTierId: 'YONKO',
      tierIndex: 4,
      titleVi: yonkoTierDef.titleVi,
      metalVi: yonkoTierDef.metalVi,
      accentHex: yonkoTierDef.accentHex,
      secondaryHex: yonkoTierDef.secondaryHex,
      division: 1,
      divisionLabel: 'I',
      divisionIndex: 0,
      stars: STARS_PER_DIVISION,
      maxStars: STARS_PER_DIVISION,
      legendStars: 0,
      isWorldKing: false,
      look: 4 * DIVISIONS_PER_TIER + 5,
      progressPct: 100,
      isMax: false,
      tier: yonkoTierMeta,
      yonkoBountyGateBlocked: false,
      yonkoBountyNeeded: 0,
      pirateKingBountyGateBlocked: true,
      pirateKingBountyNeeded,
      uncappedTierId: raw.tierId,
    };
  }

  const tierMeta: RankedProgressTierMeta = {
    ...rawTierDef,
    titleEn: RANKED_TIER_TITLE_EN[rawTierDef.id],
  };

  return {
    ...raw,
    tierId: raw.tierId,
    emblemTierId: raw.tierId,
    divisionIndex: raw.division - 1,
    tier: tierMeta,
    yonkoBountyGateBlocked: false,
    yonkoBountyNeeded: 0,
    pirateKingBountyGateBlocked: false,
    pirateKingBountyNeeded: 0,
    uncappedTierId: raw.tierId,
  };
}

export interface RankPromotionBountyBonus {
  promotedStar: boolean;
  promotedDivision: boolean;
  promotedTier: boolean;
  bountyBonus: number;
  accountXpBonus: number;
  labelVi: string;
  labelEn: string;
}

const TIER_PROMOTION_BOUNTY_BY_INDEX: readonly number[] = [
  0, // 0: EAST_BLUE (starting tier)
  120_000_000, // 1: GRAND_LINE (+120M ฿)
  165_000_000, // 2: SUPERNOVA (+165M ฿)
  220_000_000, // 3: WARLORD (+220M ฿)
  280_000_000, // 4: YONKO (+280M ฿)
  350_000_000, // 5: PIRATE_KING (+350M ฿)
];

const TIER_PROMOTION_XP_BY_INDEX: readonly number[] = [
  0,
  350,
  500,
  700,
  950,
  1_300,
];

export const STAR_PROMOTION_BOUNTY_BONUS = 8_000_000;
export const DIVISION_PROMOTION_BOUNTY_BONUS = 30_000_000;

/**
 * Computes big celebratory Wanted Bounty & Account XP bursts whenever a player advances
 * in Ranked RP:
 * - Star rank-up: `+8,000,000 ฿` per Star (+75 XP)
 * - Division rank-up: `+30,000,000 ฿` per Division (+180 XP); in Legend each new emblem look counts as one
 * - Major Tier rank-up: `+120,000,000 ฿` (Grand Line) -> `+350,000,000 ฿` (Pirate King)!
 */
export function getRankPromotionBountyBonus(
  prevRp: number,
  nextRp: number
): RankPromotionBountyBonus {
  const safePrev = Math.max(0, Math.floor(Number.isFinite(prevRp) ? prevRp : 0));
  const safeNext = Math.max(0, Math.floor(Number.isFinite(nextRp) ? nextRp : 0));

  if (safeNext <= safePrev) {
    return {
      promotedStar: false,
      promotedDivision: false,
      promotedTier: false,
      bountyBonus: 0,
      accountXpBonus: 0,
      labelVi: '',
      labelEn: '',
    };
  }

  const prevRank = getRankFromRp(safePrev);
  const nextRank = getRankFromRp(safeNext);

  const starsGained = Math.max(0, nextRank.totalStars - prevRank.totalStars);
  const promotedTier = nextRank.tierIndex > prevRank.tierIndex;
  const promotedDivision = nextRank.look > prevRank.look;
  const promotedStar = starsGained > 0 || promotedDivision || promotedTier;

  if (!promotedStar) {
    return {
      promotedStar: false,
      promotedDivision: false,
      promotedTier: false,
      bountyBonus: 0,
      accountXpBonus: 0,
      labelVi: '',
      labelEn: '',
    };
  }

  if (promotedTier) {
    let bountyBonus = 0;
    let accountXpBonus = 0;
    for (let idx = prevRank.tierIndex + 1; idx <= nextRank.tierIndex; idx++) {
      bountyBonus += TIER_PROMOTION_BOUNTY_BY_INDEX[idx] ?? 120_000_000;
      accountXpBonus += TIER_PROMOTION_XP_BY_INDEX[idx] ?? 350;
    }
    return {
      promotedStar: true,
      promotedDivision: true,
      promotedTier: true,
      bountyBonus,
      accountXpBonus,
      labelVi: `Lên hạng ${getRankName(nextRank)}!`,
      labelEn: `Promoted to ${getRankName(nextRank, 'en')}!`,
    };
  }

  if (promotedDivision) {
    const divisionsCrossed = nextRank.look - prevRank.look;
    return {
      promotedStar: true,
      promotedDivision: true,
      promotedTier: false,
      bountyBonus: DIVISION_PROMOTION_BOUNTY_BONUS * divisionsCrossed,
      accountXpBonus: 180 * divisionsCrossed,
      labelVi: `Lên hạng ${getRankName(nextRank)}!`,
      labelEn: `Promoted to ${getRankName(nextRank, 'en')}!`,
    };
  }

  const starCount = Math.max(1, starsGained);
  return {
    promotedStar: true,
    promotedDivision: false,
    promotedTier: false,
    bountyBonus: STAR_PROMOTION_BOUNTY_BONUS * starCount,
    accountXpBonus: 75 * starCount,
    labelVi: `Thăng +${starCount} Sao Hạng ★!`,
    labelEn: `+${starCount} Ranked Star ★ Promotion!`,
  };
}
