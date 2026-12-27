/**
 * Shared Account Level (Lv. 1 -> MAX Lv. 100), > 3 Billion Beri Yonko Gate,
 * 8-Island Story Conquest Bounty Table ("Phá Đảo Tăng Beri"),
 * Daily Bounty Hunter Contracts & Post-Match Infamy Multipliers Catalog.
 *
 * Pure, zero-side-effect shared module used identically across Frontend & Backend.
 */

import {
  PIRATE_KING_MIN_BOUNTY_EXCLUSIVE as COMBAT_PIRATE_KING_MIN_BOUNTY_EXCLUSIVE,
  PIRATE_KING_MIN_BOUNTY_THRESHOLD as COMBAT_PIRATE_KING_MIN_BOUNTY_THRESHOLD,
  YONKO_MIN_BOUNTY_EXCLUSIVE as COMBAT_YONKO_MIN_BOUNTY_EXCLUSIVE,
  YONKO_MIN_BOUNTY_THRESHOLD as COMBAT_YONKO_MIN_BOUNTY_THRESHOLD,
  calculateRankedStatBountyReward,
  isPirateKingBountyEligible,
  isYonkoBountyEligible,
  type CanonicalBountyRankTier,
  type CombatPerformanceGrade,
  type RankedStatBountyInput,
  type RankedStatBountyResult,
} from './combatConstants.ts';

export {
  calculateRankedStatBountyReward,
  isPirateKingBountyEligible,
  isYonkoBountyEligible,
  type CanonicalBountyRankTier,
  type CombatPerformanceGrade,
  type RankedStatBountyInput,
  type RankedStatBountyResult,
};

export const MIN_ACCOUNT_LEVEL = 1;
export const MAX_ACCOUNT_LEVEL = 100;

/** Strictly OVER 3,000,000,000 ฿ (`> 3 Tỷ ฿`) is required to ascend to Tứ Hoàng (Yonko) */
export const YONKO_MIN_BOUNTY_EXCLUSIVE = COMBAT_YONKO_MIN_BOUNTY_EXCLUSIVE; // 3_000_000_000
export const YONKO_MIN_BOUNTY_THRESHOLD = COMBAT_YONKO_MIN_BOUNTY_THRESHOLD; // 3_000_000_001

/** Strictly OVER 6,000,000,000 ฿ (`> 6 Tỷ ฿`) is required to ascend to Vua Hải Tặc (Pirate King) */
export const PIRATE_KING_MIN_BOUNTY_EXCLUSIVE = COMBAT_PIRATE_KING_MIN_BOUNTY_EXCLUSIVE; // 6_000_000_000
export const PIRATE_KING_MIN_BOUNTY_THRESHOLD = COMBAT_PIRATE_KING_MIN_BOUNTY_THRESHOLD; // 6_000_000_001

/** Instant notoriety bursts for recruiting new crewmates & upgrading Flagships */
export const HERO_UNLOCK_BOUNTY_BONUS = 25_000_000;
export const SHIP_UPGRADE_BOUNTY_BONUS = 15_000_000;
export const HERO_UNLOCK_ACCOUNT_XP = 95;
export const SHIP_UPGRADE_ACCOUNT_XP = 75;

// ==================== ACCOUNT LEVEL (Lv. 1 -> MAX Lv. 100) ====================

export interface AccountLevelRankTier {
  minLevel: number;
  maxLevel: number;
  titleVi: string;
  titleEn: string;
  accentHex: string;
}

export const ACCOUNT_LEVEL_RANK_TIERS: readonly AccountLevelRankTier[] = [
  {
    minLevel: 1,
    maxLevel: 9,
    titleVi: 'Thủy Thủ Biển Đông',
    titleEn: 'East Blue Sailor',
    accentHex: '#94a3b8',
  },
  {
    minLevel: 10,
    maxLevel: 19,
    titleVi: 'Hải Tặc Khét Tiếng',
    titleEn: 'Notorious Pirate',
    accentHex: '#38bdf8',
  },
  {
    minLevel: 20,
    maxLevel: 29,
    titleVi: 'Siêu Tân Tinh Sabaody',
    titleEn: 'Sabaody Supernova',
    accentHex: '#22d3ee',
  },
  {
    minLevel: 30,
    maxLevel: 39,
    titleVi: 'Chiến Binh Đại Hải Trình',
    titleEn: 'Grand Line Veteran',
    accentHex: '#10b981',
  },
  {
    minLevel: 40,
    maxLevel: 49,
    titleVi: 'Thất Vũ Hải Hoàng Gia',
    titleEn: 'Royal Warlord',
    accentHex: '#a855f7',
  },
  {
    minLevel: 50,
    maxLevel: 59,
    titleVi: 'Cán Bộ Tân Thế Giới',
    titleEn: 'New World Executive',
    accentHex: '#f59e0b',
  },
  {
    minLevel: 60,
    maxLevel: 69,
    titleVi: 'Tư Lệnh Hoàng Đế',
    titleEn: 'Emperor Commander',
    accentHex: '#f97316',
  },
  {
    minLevel: 70,
    maxLevel: 79,
    titleVi: 'Đại Tướng Haki Bá Vương',
    titleEn: 'Conqueror Haki Warlord',
    accentHex: '#ec4899',
  },
  {
    minLevel: 80,
    maxLevel: 89,
    titleVi: 'Ứng Viên Tứ Hoàng',
    titleEn: 'Yonko Contender',
    accentHex: '#ef4444',
  },
  {
    minLevel: 90,
    maxLevel: 99,
    titleVi: 'Tứ Hoàng Tân Thế Giới',
    titleEn: 'Emperor of the New World',
    accentHex: '#dc2626',
  },
  {
    minLevel: 100,
    maxLevel: 100,
    titleVi: 'Huyền Thoại Đỉnh Cao · MAX Lv.100',
    titleEn: 'Supreme Pirate Legend · MAX Lv.100',
    accentHex: '#fbbf24',
  },
] as const;

export function getAccountLevelRankMeta(level: number): AccountLevelRankTier {
  const safeLv = Number.isFinite(level)
    ? Math.max(MIN_ACCOUNT_LEVEL, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(level)))
    : MIN_ACCOUNT_LEVEL;
  for (let i = ACCOUNT_LEVEL_RANK_TIERS.length - 1; i >= 0; i--) {
    if (safeLv >= ACCOUNT_LEVEL_RANK_TIERS[i].minLevel) {
      return ACCOUNT_LEVEL_RANK_TIERS[i];
    }
  }
  return ACCOUNT_LEVEL_RANK_TIERS[0];
}

/**
 * XP required to advance from `level` to `level + 1`:
 * - Lv.1 -> Lv.2 = 180 XP (brisk early-game hooks)
 * - Smooth strictly-increasing curve peaking at Lv.99 -> Lv.100 = 4,800 XP
 * - Returns `0` at `level >= MAX_ACCOUNT_LEVEL` (Lv. 100)
 */
export function getXpRequiredForNextLevel(level: number): number {
  if (!Number.isFinite(level)) return 180;
  const lv = Math.floor(level);
  if (lv >= MAX_ACCOUNT_LEVEL) return 0;
  const safeLv = Math.max(MIN_ACCOUNT_LEVEL, lv);
  if (safeLv === 1) return 180;
  const d = safeLv - 1; // 1..98
  const raw = 180 + d * 16 + Math.pow(d, 1.72) * 1.1473;
  return Math.round(raw / 10) * 10;
}

const CUMULATIVE_XP_BY_LEVEL: readonly number[] = (() => {
  const table: number[] = new Array<number>(MAX_ACCOUNT_LEVEL + 1).fill(0);
  table[1] = 0;
  for (let lv = 2; lv <= MAX_ACCOUNT_LEVEL; lv++) {
    table[lv] = table[lv - 1] + getXpRequiredForNextLevel(lv - 1);
  }
  return table;
})();

/**
 * Cumulative Account XP needed to reach `level` (`Lv.1 = 0`, `Lv.2 = 180`, ..., `Lv.100 = MAX`).
 */
export function getTotalXpForLevel(level: number): number {
  if (!Number.isFinite(level)) return 0;
  const lv = Math.floor(level);
  if (lv <= MIN_ACCOUNT_LEVEL) return 0;
  if (lv >= MAX_ACCOUNT_LEVEL) return CUMULATIVE_XP_BY_LEVEL[MAX_ACCOUNT_LEVEL];
  return CUMULATIVE_XP_BY_LEVEL[lv];
}

export interface AccountLevelState {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
  isMaxLevel: boolean;
  titleVi: string;
  titleEn: string;
  accentHex: string;
}

/**
 * Resolves exact Account Level (`1..100`), progress bar %, and Grand Line title from total XP.
 * Clamps safely at Lv. 1 (for <= 0 XP) and MAX Lv. 100 (for overflow XP).
 */
export function computeAccountLevelState(totalXp: number): AccountLevelState {
  const safeTotalXp = Number.isFinite(totalXp) ? Math.max(0, Math.floor(totalXp)) : 0;

  let lo = MIN_ACCOUNT_LEVEL;
  let hi = MAX_ACCOUNT_LEVEL;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (safeTotalXp >= CUMULATIVE_XP_BY_LEVEL[mid]) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }

  const level = lo;
  const meta = getAccountLevelRankMeta(level);
  const isMaxLevel = level >= MAX_ACCOUNT_LEVEL;

  if (isMaxLevel) {
    return {
      level: MAX_ACCOUNT_LEVEL,
      totalXp: safeTotalXp,
      currentLevelXp: 0,
      nextLevelXp: 0,
      progressPct: 100,
      isMaxLevel: true,
      titleVi: meta.titleVi,
      titleEn: meta.titleEn,
      accentHex: meta.accentHex,
    };
  }

  const floorXp = CUMULATIVE_XP_BY_LEVEL[level];
  const nextLevelXp = getXpRequiredForNextLevel(level);
  const currentLevelXp = Math.max(0, safeTotalXp - floorXp);
  const rawPct = nextLevelXp > 0 ? (currentLevelXp / nextLevelXp) * 100 : 100;
  const progressPct = Math.max(0, Math.min(100, Math.round(rawPct * 10) / 10));

  return {
    level,
    totalXp: safeTotalXp,
    currentLevelXp,
    nextLevelXp,
    progressPct,
    isMaxLevel: false,
    titleVi: meta.titleVi,
    titleEn: meta.titleEn,
    accentHex: meta.accentHex,
  };
}

/**
 * Automatic instant Wanted Bounty surge granted on EVERY single Account Level-Up (`Lv. 2 .. Lv. 100`):
 * - Scales smoothly from `+1,500,000 ฿` at Lv. 2 up to `+35,000,000 ฿` at Lv. 90–100!
 * - Returns `0` for `newLevel <= 1` or `newLevel > MAX_ACCOUNT_LEVEL`.
 */
export function getLevelUpInstantBountyReward(newLevel: number): number {
  if (!Number.isFinite(newLevel)) return 0;
  const lv = Math.floor(newLevel);
  if (lv < 2 || lv > MAX_ACCOUNT_LEVEL) return 0;

  if (lv <= 9) {
    return 1_500_000 + (lv - 2) * 350_000; // 1.5M .. 3.95M
  }
  if (lv <= 19) {
    return 4_500_000 + (lv - 10) * 500_000; // 4.5M .. 9.0M
  }
  if (lv <= 29) {
    return 9_500_000 + (lv - 20) * 550_000; // 9.5M .. 14.45M
  }
  if (lv <= 49) {
    return 15_000_000 + (lv - 30) * 400_000; // 15.0M .. 22.6M
  }
  if (lv <= 69) {
    return 23_000_000 + (lv - 50) * 300_000; // 23.0M .. 28.7M
  }
  if (lv <= 89) {
    return 29_000_000 + (lv - 70) * 250_000; // 29.0M .. 33.75M
  }
  return 34_000_000 + (lv - 90) * 100_000; // 34.0M .. 35.0M (Lv. 90..100)
}

/**
 * Sums all instant level-up Bounty rewards when jumping from `oldLevel` to `newLevel`.
 */
export function getLevelUpInstantBountySum(oldLevel: number, newLevel: number): number {
  const start = Math.max(2, Math.floor(Number.isFinite(oldLevel) ? oldLevel : 1) + 1);
  const end = Math.min(MAX_ACCOUNT_LEVEL, Math.floor(Number.isFinite(newLevel) ? newLevel : 1));
  if (end < start) return 0;
  let total = 0;
  for (let lv = start; lv <= end; lv++) {
    total += getLevelUpInstantBountyReward(lv);
  }
  return total;
}

export interface AccountLevelMilestone {
  id: string;
  level: number;
  badgeVi: string;
  badgeEn: string;
  titleVi: string;
  titleEn: string;
  rewardBounty: number;
  rewardGold: number;
  rewardDiamonds: number;
  accentHex: string;
}

/**
 * 14 Exciting Account Level Milestones (`Lv. 2, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100`)
 * delivering massive Wanted Bounty bursts (`+3M ฿` -> `+350M ฿`), Gold & Seastone Diamonds!
 */
export const ACCOUNT_LEVEL_MILESTONES: readonly AccountLevelMilestone[] = [
  {
    id: 'acct_ms_lv2',
    level: 2,
    badgeVi: 'MỐC LV.2 · KHỞI HÀNH',
    badgeEn: 'LV.2 · FIRST SAIL',
    titleVi: 'Lệnh Truy Nã Đầu Đời · Cấp 2',
    titleEn: 'First Wanted Poster · Lv.2',
    rewardBounty: 3_000_000,
    rewardGold: 700,
    rewardDiamonds: 15,
    accentHex: '#94a3b8',
  },
  {
    id: 'acct_ms_lv5',
    level: 5,
    badgeVi: 'MỐC LV.5 · BIỂN ĐÔNG',
    badgeEn: 'LV.5 · EAST BLUE',
    titleVi: 'Nổi Danh Biển Đông · Cấp 5',
    titleEn: 'East Blue Rising Star · Lv.5',
    rewardBounty: 8_000_000,
    rewardGold: 1_200,
    rewardDiamonds: 15,
    accentHex: '#38bdf8',
  },
  {
    id: 'acct_ms_lv10',
    level: 10,
    badgeVi: 'MỐC LV.10 · TÂN BINH',
    badgeEn: 'LV.10 · NOTORIOUS',
    titleVi: 'Hải Tặc Khét Tiếng · Cấp 10',
    titleEn: 'Notorious Pirate Captain · Lv.10',
    rewardBounty: 18_000_000,
    rewardGold: 2_000,
    rewardDiamonds: 20,
    accentHex: '#38bdf8',
  },
  {
    id: 'acct_ms_lv15',
    level: 15,
    badgeVi: 'MỐC LV.15 · NÚI ĐẢO NGƯỢC',
    badgeEn: 'LV.15 · REVERSE MTN',
    titleVi: 'Vượt Núi Đảo Ngược · Cấp 15',
    titleEn: 'Reverse Mountain Breaker · Lv.15',
    rewardBounty: 28_000_000,
    rewardGold: 2_700,
    rewardDiamonds: 25,
    accentHex: '#22d3ee',
  },
  {
    id: 'acct_ms_lv20',
    level: 20,
    badgeVi: 'MỐC LV.20 · SIÊU TÂN TINH',
    badgeEn: 'LV.20 · SUPERNOVA',
    titleVi: 'Thế Hệ Tồi Tệ Nhất · Cấp 20',
    titleEn: 'Worst Generation Supernova · Lv.20',
    rewardBounty: 42_000_000,
    rewardGold: 3_700,
    rewardDiamonds: 30,
    accentHex: '#22d3ee',
  },
  {
    id: 'acct_ms_lv25',
    level: 25,
    badgeVi: 'MỐC LV.25 · ĐẢO TRỜI',
    badgeEn: 'LV.25 · SKYSEA',
    titleVi: 'Chinh Phục Biển Mây · Cấp 25',
    titleEn: 'Sky Sea Conqueror · Lv.25',
    rewardBounty: 55_000_000,
    rewardGold: 4_600,
    rewardDiamonds: 35,
    accentHex: '#10b981',
  },
  {
    id: 'acct_ms_lv30',
    level: 30,
    badgeVi: 'MỐC LV.30 · ĐẠI HẢI TRÌNH',
    badgeEn: 'LV.30 · GRAND LINE',
    titleVi: 'Chiến Binh Đại Hải Trình · Cấp 30',
    titleEn: 'Grand Line Veteran · Lv.30',
    rewardBounty: 75_000_000,
    rewardGold: 6_000,
    rewardDiamonds: 45,
    accentHex: '#10b981',
  },
  {
    id: 'acct_ms_lv40',
    level: 40,
    badgeVi: 'MỐC LV.40 · THẤT VŨ HẢI',
    badgeEn: 'LV.40 · WARLORD',
    titleVi: 'Thất Vũ Hải Hoàng Gia · Cấp 40',
    titleEn: 'Royal Warlord of the Sea · Lv.40',
    rewardBounty: 105_000_000,
    rewardGold: 8_000,
    rewardDiamonds: 60,
    accentHex: '#a855f7',
  },
  {
    id: 'acct_ms_lv50',
    level: 50,
    badgeVi: 'MỐC LV.50 · TÂN THẾ GIỚI',
    badgeEn: 'LV.50 · NEW WORLD',
    titleVi: 'Bá Chủ Nửa Chặng Hải Trình · Cấp 50',
    titleEn: 'New World Halfway Sovereign · Lv.50',
    rewardBounty: 140_000_000,
    rewardGold: 11_500,
    rewardDiamonds: 80,
    accentHex: '#f59e0b',
  },
  {
    id: 'acct_ms_lv60',
    level: 60,
    badgeVi: 'MỐC LV.60 · TƯ LỆNH',
    badgeEn: 'LV.60 · COMMANDER',
    titleVi: 'Tư Lệnh Hoàng Đế · Cấp 60',
    titleEn: 'First Yonko Commander · Lv.60',
    rewardBounty: 175_000_000,
    rewardGold: 15_000,
    rewardDiamonds: 100,
    accentHex: '#f97316',
  },
  {
    id: 'acct_ms_lv70',
    level: 70,
    badgeVi: 'MỐC LV.70 · HAKI BÁ VƯƠNG',
    badgeEn: 'LV.70 · CONQUEROR',
    titleVi: 'Đại Tướng Haki Bá Vương · Cấp 70',
    titleEn: 'Conqueror Haki Master · Lv.70',
    rewardBounty: 210_000_000,
    rewardGold: 19_000,
    rewardDiamonds: 120,
    accentHex: '#ec4899',
  },
  {
    id: 'acct_ms_lv80',
    level: 80,
    badgeVi: 'MỐC LV.80 · ỨNG VIÊN TỨ HOÀNG',
    badgeEn: 'LV.80 · YONKO CONTENDER',
    titleVi: 'Ứng Viên Tứ Hoàng Tân Thế Giới · Cấp 80',
    titleEn: 'New World Yonko Contender · Lv.80',
    rewardBounty: 250_000_000,
    rewardGold: 25_000,
    rewardDiamonds: 150,
    accentHex: '#ef4444',
  },
  {
    id: 'acct_ms_lv90',
    level: 90,
    badgeVi: 'MỐC LV.90 · TỨ HOÀNG',
    badgeEn: 'LV.90 · EMPEROR',
    titleVi: 'Uy Chấn Tứ Hoàng · Cấp 90',
    titleEn: 'Emperor of the Sea · Lv.90',
    rewardBounty: 290_000_000,
    rewardGold: 33_000,
    rewardDiamonds: 200,
    accentHex: '#dc2626',
  },
  {
    id: 'acct_ms_lv100',
    level: 100,
    badgeVi: 'MỐC LV.100 · MAX HUYỀN THOẠI',
    badgeEn: 'LV.100 · MAX LEGEND',
    titleVi: 'Đỉnh Cao MAX Lv.100 · Huyền Thoại Laugh Tale',
    titleEn: 'MAX Lv.100 · Laugh Tale Sovereign',
    rewardBounty: 350_000_000,
    rewardGold: 55_000,
    rewardDiamonds: 400,
    accentHex: '#fbbf24',
  },
] as const;

export function getAccountLevelMilestoneForLevel(
  level: number
): AccountLevelMilestone | null {
  const lv = Math.floor(Number.isFinite(level) ? level : 0);
  return ACCOUNT_LEVEL_MILESTONES.find((m) => m.level === lv) ?? null;
}

export function getAccountLevelMilestoneById(
  id: string
): AccountLevelMilestone | null {
  return ACCOUNT_LEVEL_MILESTONES.find((m) => m.id === id) ?? null;
}

// ==================== 8-ISLAND STORY CONQUEST BOUNTY TABLE ("PHÁ ĐẢO TĂNG BERI") ====================

export interface StoryIslandConquestReward {
  islandIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  islandId: string;
  stageKey: string;
  badgeVi: string;
  badgeEn: string;
  nameVi: string;
  nameEn: string;
  bossNameVi: string;
  bossNameEn: string;
  descriptionVi: string;
  descriptionEn: string;
  firstClearBounty: number;
  repeatClearBounty: number;
  rewardAccountXp: number;
  rewardGold: number;
  rewardDiamonds: number;
  accentHex: string;
}

/**
 * 8-Island Story Conquest Bounty Table ("Phá Đảo Tăng Beri"):
 * Total first-clear Bounty across all 8 islands = `1,105,000,000 ฿` (> 1.1 Tỷ ฿!).
 */
export const STORY_ISLAND_CONQUEST_REWARDS: readonly StoryIslandConquestReward[] = [
  {
    islandIndex: 1,
    islandId: 'island_1_east_blue',
    stageKey: 'grandline',
    badgeVi: 'ĐẢO 1 · BIỂN ĐÔNG',
    badgeEn: 'ISLAND 1 · EAST BLUE',
    nameVi: 'Biển Đông · Bình Minh Ra Khơi',
    nameEn: 'East Blue · Romance Dawn',
    bossNameVi: 'Đại Tá Smoker · Thợ Săn Trắng',
    bossNameEn: 'Captain Smoker · White Hunter',
    descriptionVi:
      'Phá vòng vây Hải Quân tại cửa ngõ Biển Đông để nhận lệnh truy nã đầu tiên bùng nổ +15 Triệu ฿!',
    descriptionEn:
      'Break the East Blue Navy blockade to claim your first +15M ฿ Wanted Poster surge!',
    firstClearBounty: 15_000_000,
    repeatClearBounty: 3_000_000,
    rewardAccountXp: 120,
    rewardGold: 450,
    rewardDiamonds: 15,
    accentHex: '#38bdf8',
  },
  {
    islandIndex: 2,
    islandId: 'island_2_alabasta',
    stageKey: 'skypiea_shandora',
    badgeVi: 'ĐẢO 2 · ALABASTA',
    badgeEn: 'ISLAND 2 · ALABASTA',
    nameVi: 'Vương Quốc Sa Mạc Alabasta',
    nameEn: 'Alabasta Desert Kingdom',
    bossNameVi: 'Thất Vũ Hải Crocodile · Bão Cát Sa Mạc',
    bossNameEn: 'Warlord Crocodile · Desert Storm',
    descriptionVi:
      'Đập tan âm mưu Baroque Works giữa bão cát Alabasta — tăng vọt +35 Triệu ฿ tiền truy nã!',
    descriptionEn:
      'Shatter Baroque Works across Alabasta sands to surge your Bounty by +35M ฿!',
    firstClearBounty: 35_000_000,
    repeatClearBounty: 5_000_000,
    rewardAccountXp: 180,
    rewardGold: 600,
    rewardDiamonds: 20,
    accentHex: '#facc15',
  },
  {
    islandIndex: 3,
    islandId: 'island_3_enies_lobby',
    stageKey: 'enies_lobby',
    badgeVi: 'ĐẢO 3 · ENIES LOBBY',
    badgeEn: 'ISLAND 3 · ENIES LOBBY',
    nameVi: 'Đảo Tư Pháp Enies Lobby',
    nameEn: 'Enies Lobby Judicial Island',
    bossNameVi: 'CP9 & Đỉnh Tháp Tư Pháp',
    bossNameEn: 'Judicial Tower Reckoning',
    descriptionVi:
      'Tuyên chiến Chính Phủ Thế Giới trên Tháp Tư Pháp — rinh nóng +60 Triệu ฿ tiền truy nã!',
    descriptionEn:
      'Declare war on the World Government atop the Tower of Law for +60M ฿ Bounty!',
    firstClearBounty: 60_000_000,
    repeatClearBounty: 7_500_000,
    rewardAccountXp: 250,
    rewardGold: 800,
    rewardDiamonds: 25,
    accentHex: '#60a5fa',
  },
  {
    islandIndex: 4,
    islandId: 'island_4_marineford',
    stageKey: 'marineford',
    badgeVi: 'ĐẢO 4 · MARINEFORD',
    badgeEn: 'ISLAND 4 · MARINEFORD',
    nameVi: 'Tổng Bộ Hải Quân Marineford',
    nameEn: 'Marineford Summit War',
    bossNameVi: 'Đô Đốc Akainu · Công Lý Tuyệt Đối',
    bossNameEn: 'Admiral Akainu · Meteor Volcano',
    descriptionVi:
      'Sống sót giữa Thượng Đỉnh Chiến và mưa dung nham Đô Đốc — thưởng khủng +95 Triệu ฿!',
    descriptionEn:
      'Survive the Summit War and Admiral Akainu’s magma fury to earn +95M ฿ Bounty!',
    firstClearBounty: 95_000_000,
    repeatClearBounty: 10_500_000,
    rewardAccountXp: 340,
    rewardGold: 1_050,
    rewardDiamonds: 35,
    accentHex: '#f97316',
  },
  {
    islandIndex: 5,
    islandId: 'island_5_dressrosa',
    stageKey: 'dressrosa',
    badgeVi: 'ĐẢO 5 · DRESSROSA',
    badgeEn: 'ISLAND 5 · DRESSROSA',
    nameVi: 'Đấu Trường Corrida Dressrosa',
    nameEn: 'Dressrosa Corrida Colosseum',
    bossNameVi: 'Thiên Dạ Xoa Doflamingo · Tơ Thức Tỉnh',
    bossNameEn: 'Doflamingo · Awakened Threads',
    descriptionVi:
      'Phá hủy Lồng Chim tại Corrida Colosseum, giải phóng Dressrosa nhận ngay +135 Triệu ฿!',
    descriptionEn:
      'Shatter the Birdcage inside Corrida Colosseum and liberate Dressrosa for +135M ฿!',
    firstClearBounty: 135_000_000,
    repeatClearBounty: 13_500_000,
    rewardAccountXp: 430,
    rewardGold: 1_300,
    rewardDiamonds: 45,
    accentHex: '#fbbf24',
  },
  {
    islandIndex: 6,
    islandId: 'island_6_whole_cake',
    stageKey: 'whole_cake_mirror',
    badgeVi: 'ĐẢO 6 · WHOLE CAKE',
    badgeEn: 'ISLAND 6 · WHOLE CAKE',
    nameVi: 'Đảo Bánh Ngọt Whole Cake',
    nameEn: 'Whole Cake Island · Totto Land',
    bossNameVi: 'Tứ Hoàng Big Mom & Katakuri',
    bossNameEn: 'Emperor Big Mom & Katakuri',
    descriptionVi:
      'Đột phá Thế Giới Gương và Tiệc Trà Tứ Hoàng Totto Land — bứt phá +175 Triệu ฿!',
    descriptionEn:
      'Crash Big Mom’s Tea Party and conquer Mirror World for a massive +175M ฿ surge!',
    firstClearBounty: 175_000_000,
    repeatClearBounty: 17_000_000,
    rewardAccountXp: 530,
    rewardGold: 1_650,
    rewardDiamonds: 55,
    accentHex: '#f472b6',
  },
  {
    islandIndex: 7,
    islandId: 'island_7_onigashima',
    stageKey: 'onigashima',
    badgeVi: 'ĐẢO 7 · ONIGASHIMA',
    badgeEn: 'ISLAND 7 · ONIGASHIMA',
    nameVi: 'Đỉnh Sọ Quỷ Onigashima',
    nameEn: 'Onigashima Skull Dome',
    bossNameVi: 'Tứ Hoàng Kaido Bách Thú',
    bossNameEn: 'Emperor Kaido of the Beasts',
    descriptionVi:
      'Quyết chiến trên đỉnh Onigashima, đánh bại Sinh Vật Mạnh Nhất Thế Giới nhận +240 Triệu ฿!',
    descriptionEn:
      'Topple Emperor Kaido atop the Skull Dome of Wano to seize +240M ฿ Bounty!',
    firstClearBounty: 240_000_000,
    repeatClearBounty: 21_000_000,
    rewardAccountXp: 640,
    rewardGold: 2_100,
    rewardDiamonds: 75,
    accentHex: '#c084fc',
  },
  {
    islandIndex: 8,
    islandId: 'island_8_elbaf_yggdrasil',
    stageKey: 'elbaf_yggdrasil',
    badgeVi: 'ĐẢO 8 · ELBAF RAGNAROK',
    badgeEn: 'ISLAND 8 · ELBAF RAGNAROK',
    nameVi: 'Đại Thụ Elbaf Yggdrasil · Ragnarok',
    nameEn: 'Elbaf Yggdrasil · Ragnarok',
    bossNameVi: 'Hoàng Tử Loki · Hắc Long Nidhogg',
    bossNameEn: 'Accursed Prince Loki · Black Dragon Nidhogg',
    descriptionVi:
      'Chinh phục chương cuối thần thoại Elbaf — khuất phục Loki & Ragnir nổ hũ +350 Triệu ฿!',
    descriptionEn:
      'Conquer the mythic finale beneath Yggdrasil and vanquish Loki for +350M ฿ Bounty!',
    firstClearBounty: 350_000_000,
    repeatClearBounty: 25_000_000,
    rewardAccountXp: 750,
    rewardGold: 2_800,
    rewardDiamonds: 100,
    accentHex: '#a3e635',
  },
] as const;

export const TOTAL_STORY_ISLANDS_FIRST_CLEAR_BOUNTY = STORY_ISLAND_CONQUEST_REWARDS.reduce(
  (sum, island) => sum + island.firstClearBounty,
  0
); // 1_105_000_000 (> 1.1 Billion Beri!)

export function getStoryIslandConquestReward(
  islandIndex: number
): StoryIslandConquestReward | null {
  if (!Number.isFinite(islandIndex)) return null;
  const idx = Math.floor(islandIndex);
  return STORY_ISLAND_CONQUEST_REWARDS.find((i) => i.islandIndex === idx) ?? null;
}

// ==================== 5 DAILY BOUNTY HUNTER CONTRACTS ====================

export type DailyBountyContractMetric =
  | 'STORY_ISLAND_CLEAR'
  | 'WIN_STREAK'
  | 'BOSS_RAID_CLEAR'
  | 'MAX_COMBO'
  | 'RANKED_WINS';

export interface DailyBountyContract {
  id: string;
  metric: DailyBountyContractMetric;
  badgeVi: string;
  badgeEn: string;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  target: number;
  rewardBounty: number;
  rewardAccountXp: number;
  rewardGold: number;
  rewardDiamonds: number;
  accentHex: string;
}

/**
 * 5 Exciting Daily Bounty Hunter Contracts granting `+12M ฿` to `+65M ฿` Beri + Account XP + Gold!
 */
export const DAILY_BOUNTY_CONTRACTS: readonly DailyBountyContract[] = [
  {
    id: 'contract_daily_island_clear',
    metric: 'STORY_ISLAND_CLEAR',
    badgeVi: 'HỢP ĐỒNG NGÀY · PHÁ ĐẢO',
    badgeEn: 'DAILY CONTRACT · ISLAND CLEAR',
    titleVi: 'Phá Đảo Hàng Ngày',
    titleEn: 'Daily Island Conquest',
    descriptionVi:
      'Chinh phục 1 Đảo bất kỳ trong Chiến Dịch 8 Đảo để kích hoạt thưởng truy nã nóng +22 Triệu ฿.',
    descriptionEn:
      'Clear any 1 Island in the 8-Island Story Campaign to trigger a +22M ฿ Wanted Bounty payout.',
    target: 1,
    rewardBounty: 22_000_000,
    rewardAccountXp: 140,
    rewardGold: 1_200,
    rewardDiamonds: 0,
    accentHex: '#38bdf8',
  },
  {
    id: 'contract_daily_streak_3',
    metric: 'WIN_STREAK',
    badgeVi: 'HỢP ĐỒNG NGÀY · CHUỖI THẮNG',
    badgeEn: 'DAILY CONTRACT · HOT STREAK',
    titleVi: 'Chuỗi Thắng Truy Nã 3 Trận',
    titleEn: '3-Win Wanted Streak',
    descriptionVi:
      'Giành chuỗi 3 trận thắng liên tiếp khiến Hải Quân báo động đỏ — thưởng ngay +42 Triệu ฿!',
    descriptionEn:
      'Chain 3 consecutive victories to trigger a Navy Red Alert and collect +42M ฿ Bounty!',
    target: 3,
    rewardBounty: 42_000_000,
    rewardAccountXp: 220,
    rewardGold: 1_600,
    rewardDiamonds: 5,
    accentHex: '#f97316',
  },
  {
    id: 'contract_daily_yonko_boss',
    metric: 'BOSS_RAID_CLEAR',
    badgeVi: 'HỢP ĐỒNG NGÀY · SIÊU BOSS',
    badgeEn: 'DAILY CONTRACT · YONKO RAID',
    titleVi: 'Săn Siêu Boss Tứ Hoàng',
    titleEn: 'Yonko Super-Boss Hunt',
    descriptionVi:
      'Hạ gục 1 Siêu Boss Tứ Hoàng (Kaido, Big Mom, Râu Đen hoặc Loki) để rinh thưởng lớn nhất +65 Triệu ฿!',
    descriptionEn:
      'Vanquish any Yonko Super-Boss (Kaido, Big Mom, Blackbeard, or Loki) for the top +65M ฿ payout!',
    target: 1,
    rewardBounty: 65_000_000,
    rewardAccountXp: 280,
    rewardGold: 2_200,
    rewardDiamonds: 5,
    accentHex: '#ef4444',
  },
  {
    id: 'contract_daily_haki_combo_15',
    metric: 'MAX_COMBO',
    badgeVi: 'HỢP ĐỒNG NGÀY · SÁT THỦ HAKI',
    badgeEn: 'DAILY CONTRACT · HAKI ASSASSIN',
    titleVi: 'Sát Thủ Haki · 15+ Combo',
    titleEn: 'Haki Assassin · 15+ Combo',
    descriptionVi:
      'Tung chuỗi liên kích từ 15 Hits trở lên trong trận để khẳng định kỹ năng và nhận +12 Triệu ฿!',
    descriptionEn:
      'Land an unbroken 15+ Hit Combo in combat to showcase Haki mastery and earn +12M ฿!',
    target: 15,
    rewardBounty: 12_000_000,
    rewardAccountXp: 110,
    rewardGold: 950,
    rewardDiamonds: 0,
    accentHex: '#ec4899',
  },
  {
    id: 'contract_daily_ranked_2',
    metric: 'RANKED_WINS',
    badgeVi: 'HỢP ĐỒNG NGÀY · ĐẤU HẠNG',
    badgeEn: 'DAILY CONTRACT · RANKED APEX',
    titleVi: 'Đỉnh Cao Đấu Hạng 2 Thắng',
    titleEn: 'Ranked Apex · 2 Victories',
    descriptionVi:
      'Thắng 2 trận Đấu Hạng Công Bằng (1v1, 2v2 hoặc 5v5) để bứt tốc tiến gần ngưỡng > 3 Tỷ ฿ Tứ Hoàng!',
    descriptionEn:
      'Win 2 Fair-Play Ranked matches (1v1, 2v2, or 5v5) to accelerate toward the > 3B ฿ Yonko threshold!',
    target: 2,
    rewardBounty: 35_000_000,
    rewardAccountXp: 200,
    rewardGold: 1_700,
    rewardDiamonds: 0,
    accentHex: '#fbbf24',
  },
] as const;

export function getDailyBountyContractById(
  contractId: string
): DailyBountyContract | null {
  return DAILY_BOUNTY_CONTRACTS.find((c) => c.id === contractId) ?? null;
}

// ==================== POST-MATCH INFAMY MULTIPLIERS & BREAKDOWN ====================

export interface MatchInfamyBonusParams {
  didWin: boolean;
  isRanked: boolean;
  winStreak: number;
  maxCombo: number;
  usedUltimate: boolean;
  usedAwakening: boolean;
  defeatedHigherBounty?: boolean;
  isBossRaid?: boolean;
  isStoryClear?: boolean;
  storyIslandIndex?: number;
  isFirstStoryClear?: boolean;
  baseMatchBounty?: number;
}

export interface MatchInfamyBreakdownItem {
  id: string;
  labelVi: string;
  labelEn: string;
  bountyBonus: number;
}

export interface MatchInfamyBonusResult {
  totalBountyBonus: number;
  accountXpGain: number;
  winStreakMultiplier: number;
  breakdown: MatchInfamyBreakdownItem[];
}

export function getWinStreakInfamyMultiplier(winStreak: number): number {
  const streak = Number.isFinite(winStreak) ? Math.max(0, Math.floor(winStreak)) : 0;
  if (streak >= 5) return 2.0;
  if (streak >= 3) return 1.5;
  if (streak >= 2) return 1.25;
  return 1.0;
}

/**
 * Calculates addictive post-match Wanted Bounty bonus breakdown & Account XP gain:
 * - Win Streak multiplier: `2w = 1.25x (+25%)`, `3w = 1.5x (+50%)`, `5w+ = 2.0x (+100%)`
 * - Giant-Slayer upset (`defeatedHigherBounty`): `+35%`
 * - Combo Style: `15+ hits = +4M ฿`, `25+ hits = +10M ฿`
 * - Ultimate Finisher: `+5M ฿`
 * - Awakening Surge: `+3M ฿`
 * - Boss Raid Conquest: `+45M ฿`
 * - Story Island Conquest: adds Island `firstClearBounty` (or `repeatClearBounty`) + Island Account XP
 */
export function calculateMatchInfamyBonus(
  params: MatchInfamyBonusParams
): MatchInfamyBonusResult {
  const safeStreak = Number.isFinite(params.winStreak)
    ? Math.max(0, Math.floor(params.winStreak))
    : 0;
  const safeCombo = Number.isFinite(params.maxCombo)
    ? Math.max(0, Math.floor(params.maxCombo))
    : 0;

  const breakdown: MatchInfamyBreakdownItem[] = [];
  const winStreakMultiplier = params.didWin ? getWinStreakInfamyMultiplier(safeStreak) : 1.0;

  let accountXpGain = params.didWin
    ? params.isRanked
      ? 140
      : 95
    : params.isRanked
      ? 55
      : 40;

  let styleSubtotal = 0;

  // 1. Combo Style Bonus
  if (safeCombo >= 25) {
    const bonus = params.didWin ? 10_000_000 : 2_500_000;
    styleSubtotal += bonus;
    accountXpGain += 35;
    breakdown.push({
      id: 'combo_style_25',
      labelVi: 'Liên Kích Haki 25+ Combo',
      labelEn: '25+ Hit Haki Combo Master',
      bountyBonus: bonus,
    });
  } else if (safeCombo >= 15) {
    const bonus = params.didWin ? 4_000_000 : 1_000_000;
    styleSubtotal += bonus;
    accountXpGain += 15;
    breakdown.push({
      id: 'combo_style_15',
      labelVi: 'Chuỗi Liên Kích 15+ Combo',
      labelEn: '15+ Hit Combo Style',
      bountyBonus: bonus,
    });
  }

  // 2. Ultimate Finisher Bonus
  if (params.usedUltimate) {
    const bonus = params.didWin ? 5_000_000 : 1_000_000;
    styleSubtotal += bonus;
    accountXpGain += 20;
    breakdown.push({
      id: 'ultimate_finisher',
      labelVi: 'Kết Liễu Tuyệt Kỹ Ultimate',
      labelEn: 'Ultimate Finisher Bonus',
      bountyBonus: bonus,
    });
  }

  // 3. Awakening Surge Bonus
  if (params.usedAwakening) {
    const bonus = params.didWin ? 3_000_000 : 750_000;
    styleSubtotal += bonus;
    accountXpGain += 15;
    breakdown.push({
      id: 'awakening_surge',
      labelVi: 'Bùng Nổ Thức Tỉnh Haki',
      labelEn: 'Awakening Surge Bonus',
      bountyBonus: bonus,
    });
  }

  if (params.didWin) {
    const anchorBase =
      typeof params.baseMatchBounty === 'number' &&
      Number.isFinite(params.baseMatchBounty) &&
      params.baseMatchBounty > 0
        ? Math.floor(params.baseMatchBounty)
        : params.isRanked
          ? 24_000_000
          : 12_000_000;
    const multiplierAnchor = anchorBase + styleSubtotal;

    // 4. Win Streak Multiplier Bonus (2w = 1.25x, 3w = 1.5x, 5w+ = 2.0x)
    if (winStreakMultiplier > 1.0) {
      const extraFraction = winStreakMultiplier - 1.0;
      const streakBonus = Math.round((multiplierAnchor * extraFraction) / 10_000) * 10_000;
      const multLabel = `${winStreakMultiplier}x`;
      accountXpGain += safeStreak >= 5 ? 70 : safeStreak >= 3 ? 40 : 20;
      breakdown.push({
        id: safeStreak >= 5 ? 'win_streak_5x' : safeStreak >= 3 ? 'win_streak_3x' : 'win_streak_2x',
        labelVi: `Chuỗi Thắng ${safeStreak} Trận (${multLabel} Truy Nã)`,
        labelEn: `${safeStreak}-Win Streak (${multLabel} Infamy)`,
        bountyBonus: streakBonus,
      });
    }

    // 5. Giant-Slayer Upset Bonus (+35%)
    if (params.defeatedHigherBounty) {
      const upsetBonus = Math.round((multiplierAnchor * 0.35) / 10_000) * 10_000;
      accountXpGain += 45;
      breakdown.push({
        id: 'giant_slayer_upset',
        labelVi: 'Hạ Gục Đối Thủ Truy Nã Cao Hơn (+35%)',
        labelEn: 'Giant-Slayer Upset (+35%)',
        bountyBonus: upsetBonus,
      });
    }

    // 6. Boss Raid Conquest Bonus (+45M ฿)
    if (params.isBossRaid) {
      accountXpGain += 160;
      breakdown.push({
        id: 'boss_raid_conquest',
        labelVi: 'Hạ Gục Siêu Boss Tứ Hoàng',
        labelEn: 'Yonko Boss Raid Conquest',
        bountyBonus: 45_000_000,
      });
    }

    // 7. 8-Island Story Conquest Clear Bonus
    if (params.isStoryClear) {
      const island =
        getStoryIslandConquestReward(params.storyIslandIndex ?? 1) ??
        STORY_ISLAND_CONQUEST_REWARDS[0];
      const storyBonus = params.isFirstStoryClear
        ? island.firstClearBounty
        : island.repeatClearBounty;
      accountXpGain += island.rewardAccountXp;
      breakdown.push({
        id: params.isFirstStoryClear ? 'story_island_first_clear' : 'story_island_clear',
        labelVi: params.isFirstStoryClear
          ? `Phá Đảo Lần Đầu · ${island.nameVi}`
          : `Phá Đảo · ${island.nameVi}`,
        labelEn: params.isFirstStoryClear
          ? `First Island Clear · ${island.nameEn}`
          : `Island Conquest · ${island.nameEn}`,
        bountyBonus: storyBonus,
      });
    }
  }

  const totalBountyBonus = breakdown.reduce((sum, item) => sum + item.bountyBonus, 0);

  return {
    totalBountyBonus,
    accountXpGain,
    winStreakMultiplier,
    breakdown,
  };
}
