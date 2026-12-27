/**
 * Shared Bilingual (`vi` / `en`) Live Events, Weekly Challenges & Bounty Missions Catalog.
 * Pure, zero-side-effect shared module used identically by Frontend (`LiveOpsModals.tsx`, Lobby badges)
 * and Backend (`server.ts`, `src/server/services.ts` authoritative claim validation).
 */

import type { BountyRankTier } from './combatConstants.ts';
import { YONKO_MIN_BOUNTY_THRESHOLD } from './combatConstants.ts';
import { computeAccountLevelState } from './accountProgressionCatalog.ts';
import type { FighterId } from './economyCatalog.ts';

export type ExtendedQuestPeriod = 'DAILY' | 'WEEKLY' | 'ACHIEVEMENT';
export type ExtendedQuestCategory = 'STANDARD' | 'RANKED_BOUNTY';

export type ExtendedQuestMetricType =
  | 'FIRST_BLOOD_WIN'
  | 'PLAY_MATCHES'
  | 'TRIGGER_AWAKENINGS'
  | 'UNLEASH_ULTIMATE'
  | 'SHIP_BROADSIDE_100'
  | 'DEAL_TOTAL_DAMAGE'
  | 'RANKED_1V1_WINS'
  | 'BOSS_OR_STORY_CLEARS'
  | 'SQUAD_3V3_WIN'
  | 'MAX_COMBO_HITS'
  | 'UPGRADE_RUNE_OR_MASTERY'
  | 'REACH_BOUNTY_THRESHOLD'
  | 'UNLOCK_HEROES_COUNT'
  | 'CLEAR_STORY_CHAPTER'
  | 'WIN_STREAK_COUNT'
  | 'BOSS_RAID_CLEARS'
  | 'ULTIMATE_KO_COUNT'
  | 'REACH_ACCOUNT_LEVEL';

export type QuestActionRouteTarget =
  | 'PLAY_RANKED_1V1'
  | 'PLAY_SQUAD_3V3'
  | 'PLAY_BOSS_RAID'
  | 'PLAY_STORY_SAGA'
  | 'OPEN_ROSTER_MASTERY'
  | 'OPEN_SHIP_DOCK';

export interface ExtendedQuestDefinition {
  id: string;
  period: ExtendedQuestPeriod;
  category?: ExtendedQuestCategory;
  metric: ExtendedQuestMetricType;
  iconKey:
    | 'SWORD'
    | 'FLAME'
    | 'ZAP'
    | 'CROWN'
    | 'ANCHOR'
    | 'SHIELD'
    | 'TARGET'
    | 'SPARKLES'
    | 'TROPHY'
    | 'COMPASS';
  badgeVi: string;
  badgeEn: string;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  target: number;
  activityPoints: number;
  rewardGold: number;
  rewardDiamonds: number;
  rewardPassXp: number;
  rewardBounty?: number;
  rewardAccountXp?: number;
  rewardRuneId?: string;
  accentHex: string;
  actionTarget: QuestActionRouteTarget;
  ctaVi: string;
  ctaEn: string;
}

/**
 * 24 Diverse Rewarding Missions across `DAILY` (8), `WEEKLY` (8), and `ACHIEVEMENT` (8),
 * including 10 dedicated Ranked & Bounty-Grinding quests (`category: 'RANKED_BOUNTY'`).
 * Grants generous Wanted Bounty (`+5M – +350M ฿`), Account XP, Gold, KC & Bounty Pass XP!
 */
export const EXTENDED_DAILY_WEEKLY_QUESTS: readonly ExtendedQuestDefinition[] = [
  // ==================== DAILY MISSIONS (6 STANDARD) ====================
  {
    id: 'eq_daily_first_blood',
    period: 'DAILY',
    category: 'STANDARD',
    metric: 'FIRST_BLOOD_WIN',
    iconKey: 'SWORD',
    badgeVi: 'NGÀY · CHIẾN CÔNG ĐẦU',
    badgeEn: 'DAILY · FIRST BLOOD',
    titleVi: 'Chiến Công Đầu Ngày: Giành 1 Trận Thắng',
    titleEn: 'First Blood Win: Claim 1 Victory Today',
    descriptionVi:
      'Giành chiến thắng đầu tiên trong ngày ở bất kỳ chế độ Đấu Hạng, PvE Cốt Truyện hoặc Đấu Tập.',
    descriptionEn:
      'Secure your first victory of the day in Ranked PvP, Story Campaign, Boss Raid, or Versus.',
    target: 1,
    activityPoints: 20,
    rewardGold: 850,
    rewardDiamonds: 0,
    rewardPassXp: 85,
    rewardBounty: 8_000_000,
    rewardAccountXp: 85,
    rewardRuneId: 'rune_green_victory_quest',
    accentHex: '#10b981',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Xuất Chiến Ngay',
    ctaEn: 'Battle Now',
  },
  {
    id: 'eq_daily_play_3',
    period: 'DAILY',
    category: 'STANDARD',
    metric: 'PLAY_MATCHES',
    iconKey: 'COMPASS',
    badgeVi: 'NGÀY · TUẦN TIỄU',
    badgeEn: 'DAILY · PATROL',
    titleVi: 'Hải Trình Sôi Động: Tham Chiến 3 Trận',
    titleEn: 'Grand Line Patrol: Play 3 Matches',
    descriptionVi:
      'Hoàn thành 3 trận đại chiến bất kỳ để tích lũy kinh nghiệm thực chiến và nhận Kim Cương Hải Lâu Thạch.',
    descriptionEn:
      'Complete 3 matches across any arena or story mode to earn Gold, Pass XP, and Seastone Diamonds.',
    target: 3,
    activityPoints: 20,
    rewardGold: 1050,
    rewardDiamonds: 0,
    rewardPassXp: 110,
    rewardBounty: 10_000_000,
    rewardAccountXp: 105,
    rewardRuneId: 'rune_purple_crit_quest',
    accentHex: '#38bdf8',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Vào Đấu Trường',
    ctaEn: 'Enter Arena',
  },
  {
    id: 'eq_daily_awaken_2',
    period: 'DAILY',
    category: 'STANDARD',
    metric: 'TRIGGER_AWAKENINGS',
    iconKey: 'ZAP',
    badgeVi: 'NGÀY · THỨC TỈNH',
    badgeEn: 'DAILY · AWAKENING',
    titleVi: 'Bùng Nổ Bá Khí: Kích Hoạt 2 Lần Thức Tỉnh',
    titleEn: 'Haki Surge: Trigger 2 Awakenings',
    descriptionVi:
      'Tích đầy Thanh Nộ và bấm [U] hoặc [T] thức tỉnh dạng chiến đấu (Gear 5, Asura, Ifrit Jambe, Hybrid...) 2 lần.',
    descriptionEn:
      'Fill your Rage Gauge and trigger Awakening transformations ([U] / [T]) twice in combat.',
    target: 2,
    activityPoints: 15,
    rewardGold: 800,
    rewardDiamonds: 0,
    rewardPassXp: 80,
    rewardBounty: 7_500_000,
    rewardAccountXp: 80,
    accentHex: '#a855f7',
    actionTarget: 'PLAY_STORY_SAGA',
    ctaVi: 'Thử Thách Ngay',
    ctaEn: 'Awaken Now',
  },
  {
    id: 'eq_daily_ultimate_1',
    period: 'DAILY',
    category: 'STANDARD',
    metric: 'UNLEASH_ULTIMATE',
    iconKey: 'FLAME',
    badgeVi: 'NGÀY · TẤT SÁT',
    badgeEn: 'DAILY · FINISHER',
    titleVi: 'Tuyệt Kỹ Tất Sát: Tung Chiêu Cuối Ultimate',
    titleEn: 'Ultimate Finisher: Unleash 1 Ultimate Move',
    descriptionVi:
      'Khai triển thành công 1 đòn Ultimate điện ảnh [R] nghiền nát phòng tuyến đối thủ.',
    descriptionEn:
      'Unleash a cinematic Ultimate Finisher ([R]) during any match to shatter enemy defenses.',
    target: 1,
    activityPoints: 15,
    rewardGold: 630,
    rewardDiamonds: 0,
    rewardPassXp: 60,
    rewardBounty: 5_000_000,
    rewardAccountXp: 65,
    accentHex: '#f97316',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Tung Tuyệt Kỹ',
    ctaEn: 'Unleash Ultimate',
  },
  {
    id: 'eq_daily_ship_broadside_1',
    period: 'DAILY',
    category: 'STANDARD',
    metric: 'SHIP_BROADSIDE_100',
    iconKey: 'ANCHOR',
    badgeVi: 'NGÀY · PHÁO HẠM ĐỘI',
    badgeEn: 'DAILY · BROADSIDE',
    titleVi: 'Hỏa Lực Kỳ Hạm: Khai Hỏa Tàu Chiến 100% Nộ',
    titleEn: 'Flagship Broadside: Fire 100% Pirate Ship Cannon',
    descriptionVi:
      'Tích đủ 100% Nộ Tàu Hải Tặc và gọi pháo kích yểm trợ [H] từ Going Merry, Thousand Sunny hoặc Naglfar.',
    descriptionEn:
      'Charge Ship Rage to 100% and call in a devastating Pirate Ship Broadside ([H]) in battle.',
    target: 1,
    activityPoints: 15,
    rewardGold: 780,
    rewardDiamonds: 0,
    rewardPassXp: 75,
    rewardBounty: 7_000_000,
    rewardAccountXp: 75,
    accentHex: '#06b6d4',
    actionTarget: 'OPEN_SHIP_DOCK',
    ctaVi: 'Xem Xưởng Tàu',
    ctaEn: 'Open Ship Dock',
  },
  {
    id: 'eq_daily_damage_3500',
    period: 'DAILY',
    category: 'STANDARD',
    metric: 'DEAL_TOTAL_DAMAGE',
    iconKey: 'TARGET',
    badgeVi: 'NGÀY · HỦY DIỆT',
    badgeEn: 'DAILY · ASSAULT',
    titleVi: 'Sức Mạnh Tứ Hoàng: Gây 3,500 Tổng Sát Thương',
    titleEn: 'Emperor Might: Deal 3,500 Total Damage',
    descriptionVi:
      'Dồn chuỗi đòn đánh thường, EX và Chiêu Cuối gây tổng cộng 3,500 sát thương lên kẻ địch hoặc Boss.',
    descriptionEn:
      'Accumulate 3,500 total combat damage against opponents or Raid Bosses across matches.',
    target: 3_500,
    activityPoints: 20,
    rewardGold: 1150,
    rewardDiamonds: 0,
    rewardPassXp: 120,
    rewardBounty: 12_000_000,
    rewardAccountXp: 110,
    rewardRuneId: 'rune_red_quake_quest',
    accentHex: '#f43f5e',
    actionTarget: 'PLAY_BOSS_RAID',
    ctaVi: 'Dồn Sát Thương',
    ctaEn: 'Deal Damage',
  },

  // ==================== WEEKLY CHALLENGES (5 STANDARD) ====================
  {
    id: 'eq_weekly_ranked_wins_5',
    period: 'WEEKLY',
    category: 'STANDARD',
    metric: 'RANKED_1V1_WINS',
    iconKey: 'CROWN',
    badgeVi: 'TUẦN · ĐẤU HẠNG',
    badgeEn: 'WEEKLY · RANKED',
    titleVi: 'Bá Chủ Đấu Trường: Thắng 5 Trận Đấu Hạng / 1v1',
    titleEn: 'Arena Dominator: Win 5 Ranked / 1v1 Matches',
    descriptionVi:
      'Đánh bại 5 đối thủ trong Đấu Hạng Công Bằng 1v1 hoặc Đối Kháng để nâng cao Tiền Truy Nã.',
    descriptionEn:
      'Defeat 5 rivals in Ranked 1v1 or Duel matches to boost your Wanted Poster Bounty.',
    target: 5,
    activityPoints: 0,
    rewardGold: 2600,
    rewardDiamonds: 15,
    rewardPassXp: 220,
    rewardBounty: 35_000_000,
    rewardAccountXp: 260,
    rewardRuneId: 'rune_purple_phoenix_quest',
    accentHex: '#fbbf24',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Đấu Hạng 1v1',
    ctaEn: 'Queue Ranked 1v1',
  },
  {
    id: 'eq_weekly_boss_story_3',
    period: 'WEEKLY',
    category: 'STANDARD',
    metric: 'BOSS_OR_STORY_CLEARS',
    iconKey: 'SHIELD',
    badgeVi: 'TUẦN · VIỄN CHINH',
    badgeEn: 'WEEKLY · EXPEDITION',
    titleVi: 'Chinh Phạt Tân Thế Giới: Vượt 3 Boss Raids / Chương Truyện',
    titleEn: 'New World Raid: Clear 3 Boss Raids / Story Chapters',
    descriptionVi:
      'Hoàn thành 3 trận Săn Boss Tứ Hoàng, 2v2 Cướp Kho Báu hoặc vượt các ải Cốt Truyện Đại Hải Trình.',
    descriptionEn:
      'Complete 3 Yonko Boss Raids, 2v2 Treasure Rush matches, or Story Saga chapters.',
    target: 3,
    activityPoints: 0,
    rewardGold: 2400,
    rewardDiamonds: 10,
    rewardPassXp: 200,
    rewardBounty: 30_000_000,
    rewardAccountXp: 230,
    rewardRuneId: 'rune_green_yonko_quest',
    accentHex: '#f97316',
    actionTarget: 'PLAY_BOSS_RAID',
    ctaVi: 'Săn Boss Ngay',
    ctaEn: 'Join Raid',
  },
  {
    id: 'eq_weekly_squad_3v3_win_1',
    period: 'WEEKLY',
    category: 'STANDARD',
    metric: 'SQUAD_3V3_WIN',
    iconKey: 'TROPHY',
    badgeVi: 'TUẦN · ĐỘI HÌNH 3 TƯỚNG',
    badgeEn: 'WEEKLY · 3-HERO SQUAD',
    titleVi: 'Liên Minh Bất Bại: Thắng 1 Trận Đội Hình 3 Tướng',
    titleEn: 'Squad Elimination: Win a 3-Hero Tag Battle',
    descriptionVi:
      'Phối hợp 3 chiến tướng đổi người liên hoàn (Tag-Switch) giành chiến thắng trong chế độ 3 tướng.',
    descriptionEn:
      'Lead your 3-fighter Pirate Squad to victory in a 3-hero Squad Elimination match.',
    target: 1,
    activityPoints: 0,
    rewardGold: 2050,
    rewardDiamonds: 10,
    rewardPassXp: 185,
    rewardBounty: 24_000_000,
    rewardAccountXp: 195,
    accentHex: '#22d3ee',
    actionTarget: 'PLAY_SQUAD_3V3',
    ctaVi: 'Đấu Đội 3 Tướng',
    ctaEn: 'Play 3-Hero Squad',
  },
  {
    id: 'eq_weekly_combo_15',
    period: 'WEEKLY',
    category: 'STANDARD',
    metric: 'MAX_COMBO_HITS',
    iconKey: 'SPARKLES',
    badgeVi: 'TUẦN · KỸ NĂNG CAO',
    badgeEn: 'WEEKLY · COMBO MASTER',
    titleVi: 'Tuyệt Kỹ Liên Hoàn: Đạt Chuỗi Combo 15+ Hits',
    titleEn: 'Unbroken Flurry: Land a 15+ Hit Combo',
    descriptionVi:
      'Kết hợp đánh thường, lướt hủy chiêu và tuyệt kỹ EX tạo chuỗi liên kích từ 15 Hits trở lên.',
    descriptionEn:
      'Chain normals, dash-cancels, and EX specials into a seamless 15+ Hit Combo in battle.',
    target: 15,
    activityPoints: 0,
    rewardGold: 1950,
    rewardDiamonds: 0,
    rewardPassXp: 165,
    rewardBounty: 20_000_000,
    rewardAccountXp: 175,
    rewardRuneId: 'rune_red_nika_quest',
    accentHex: '#ec4899',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Luyện Combo',
    ctaEn: 'Chain Combo',
  },
  {
    id: 'eq_weekly_upgrade_power_1',
    period: 'WEEKLY',
    category: 'STANDARD',
    metric: 'UPGRADE_RUNE_OR_MASTERY',
    iconKey: 'ZAP',
    badgeVi: 'TUẦN · CƯỜNG HÓA',
    badgeEn: 'WEEKLY · POWER UP',
    titleVi: 'Tôi Luyện Sức Mạnh: Nâng Cấp Ngọc Hoặc Thông Thạo',
    titleEn: 'Forge Haki: Upgrade Any Rune or Mastery Node',
    descriptionVi:
      'Nâng cấp bất kỳ viên Ngọc Hộ Mệnh nào lên Lv.2+ hoặc mở khóa cấp Thông Thạo Tướng trong Kho Tướng.',
    descriptionEn:
      'Upgrade any Rune to Lv.2+ or advance a Fighter Mastery level in your Roster.',
    target: 1,
    activityPoints: 0,
    rewardGold: 1750,
    rewardDiamonds: 0,
    rewardPassXp: 150,
    rewardBounty: 18_000_000,
    rewardAccountXp: 150,
    accentHex: '#8b5cf6',
    actionTarget: 'OPEN_ROSTER_MASTERY',
    ctaVi: 'Nâng Cấp Ngay',
    ctaEn: 'Upgrade Roster',
  },

  // ==================== GRAND ACHIEVEMENTS (3 STANDARD) ====================
  {
    id: 'eq_achv_supernova_30m',
    period: 'ACHIEVEMENT',
    category: 'STANDARD',
    metric: 'REACH_BOUNTY_THRESHOLD',
    iconKey: 'CROWN',
    badgeVi: 'THÀNH TỰU · TRUY NÃ',
    badgeEn: 'ACHIEVEMENT · BOUNTY',
    titleVi: 'Danh Chấn Biển Đông: Đạt Mốc Truy Nã 30 Triệu ฿',
    titleEn: 'Grand Line Rising: Reach 30M ฿ Wanted Bounty',
    descriptionVi:
      'Nâng mức Tiền Truy Nã cao nhất chạm mốc 30,000,000 ฿ trên hành trình chinh phục Siêu Tân Tinh (100M ฿)!',
    descriptionEn:
      'Raise your peak Wanted Bounty to 30,000,000 ฿ on the road to Supernova (100M ฿)!',
    target: 30_000_000,
    activityPoints: 0,
    rewardGold: 3700,
    rewardDiamonds: 40,
    rewardPassXp: 260,
    rewardBounty: 45_000_000,
    rewardAccountXp: 340,
    accentHex: '#38bdf8',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Đua Truy Nã',
    ctaEn: 'Climb Bounty',
  },
  {
    id: 'eq_achv_unlock_5_heroes',
    period: 'ACHIEVEMENT',
    category: 'STANDARD',
    metric: 'UNLOCK_HEROES_COUNT',
    iconKey: 'TROPHY',
    badgeVi: 'THÀNH TỰU · BĂNG HẢI TẶC',
    badgeEn: 'ACHIEVEMENT · CREW ROSTER',
    titleVi: 'Hạm Đội Tinh Nhuệ: Chiêu Mộ Đủ 5 Tướng Hải Tặc',
    titleEn: 'Legendary Crew: Unlock 5 Playable Heroes',
    descriptionVi:
      'Sở hữu tối thiểu 5 chiến tướng trong Kho Tướng bằng Vàng cày chay, Vé Tướng S hoặc Kim Cương.',
    descriptionEn:
      'Recruit 5 or more playable Fighters into your crew via Gold, S-Hero Tickets, or Diamonds.',
    target: 5,
    activityPoints: 0,
    rewardGold: 3400,
    rewardDiamonds: 40,
    rewardPassXp: 250,
    rewardBounty: 55_000_000,
    rewardAccountXp: 360,
    accentHex: '#fbbf24',
    actionTarget: 'OPEN_ROSTER_MASTERY',
    ctaVi: 'Chiêu Mộ Tướng',
    ctaEn: 'Recruit Heroes',
  },
  {
    id: 'eq_achv_clear_elbaf_ch8',
    period: 'ACHIEVEMENT',
    category: 'STANDARD',
    metric: 'CLEAR_STORY_CHAPTER',
    iconKey: 'FLAME',
    badgeVi: 'THÀNH TỰU · THẦN THOẠI ELBAF',
    badgeEn: 'ACHIEVEMENT · ELBAF SAGA',
    titleVi: 'Huyền Thoại Elbaf: Chinh Phục Trọn Bộ 8 Đảo Cốt Truyện',
    titleEn: 'Elbaf Sovereign: Clear All 8 Story Saga Islands',
    descriptionVi:
      'Vượt qua thử thách đỉnh cao Đảo 8 Vương Quốc Chiến Binh Khổng Lồ Elbaf hoặc tích lũy 8 trận thắng lớn.',
    descriptionEn:
      'Conquer Island 8 of the Elbaf Giant Warrior Saga (or achieve 8 major campaign victories).',
    target: 8,
    activityPoints: 0,
    rewardGold: 5000,
    rewardDiamonds: 60,
    rewardPassXp: 300,
    rewardBounty: 120_000_000,
    rewardAccountXp: 550,
    accentHex: '#ef4444',
    actionTarget: 'PLAY_STORY_SAGA',
    ctaVi: 'Viễn Chinh Elbaf',
    ctaEn: 'Conquer Elbaf',
  },

  // ==================== 10 BRAND-NEW RANKED & BOUNTY-GRINDING QUESTS (RANKED_BOUNTY) ====================
  {
    id: 'eq_rb_ranked_wins_3',
    period: 'DAILY',
    category: 'RANKED_BOUNTY',
    metric: 'RANKED_1V1_WINS',
    iconKey: 'CROWN',
    badgeVi: 'ĐẤU HẠNG · SĂN TRUY NÃ',
    badgeEn: 'RANKED BOUNTY · DAILY',
    titleVi: 'Thợ Săn Đấu Hạng: Thắng 3 Trận Đấu Hạng',
    titleEn: 'Ranked Bounty Hunter: Win 3 Ranked Matches',
    descriptionVi:
      'Chinh phục 3 chiến thắng Đấu Hạng Công Bằng để kích nổ +25 Triệu ฿ Tiền Truy Nã & +160 XP Tài Khoản!',
    descriptionEn:
      'Claim 3 Fair-Play Ranked victories to trigger +25M ฿ Wanted Bounty & +160 Account XP!',
    target: 3,
    activityPoints: 25,
    rewardGold: 1600,
    rewardDiamonds: 8,
    rewardPassXp: 150,
    rewardBounty: 25_000_000,
    rewardAccountXp: 160,
    accentHex: '#fbbf24',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Leo Hạng Ngay',
    ctaEn: 'Queue Ranked',
  },
  {
    id: 'eq_rb_win_streak_3',
    period: 'DAILY',
    category: 'RANKED_BOUNTY',
    metric: 'WIN_STREAK_COUNT',
    iconKey: 'FLAME',
    badgeVi: 'TRUY NÃ · CHUỖI THẮNG 3',
    badgeEn: 'RANKED BOUNTY · STREAK',
    titleVi: 'Báo Động Đỏ Hải Quân: Đạt Chuỗi Thắng 3 Trận Liên Tiếp',
    titleEn: 'Navy Red Alert: Reach a 3-Match Win Streak',
    descriptionVi:
      'Thắng 3 trận liên tiếp không thua để bật hệ số 1.5x Truy Nã và nhận nóng +38 Triệu ฿!',
    descriptionEn:
      'Win 3 consecutive matches to ignite the 1.5x Infamy streak multiplier and earn +38M ฿!',
    target: 3,
    activityPoints: 25,
    rewardGold: 2100,
    rewardDiamonds: 10,
    rewardPassXp: 180,
    rewardBounty: 38_000_000,
    rewardAccountXp: 210,
    accentHex: '#f97316',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Giữ Chuỗi Thắng',
    ctaEn: 'Extend Streak',
  },
  {
    id: 'eq_rb_boss_raid_2',
    period: 'WEEKLY',
    category: 'RANKED_BOUNTY',
    metric: 'BOSS_RAID_CLEARS',
    iconKey: 'SHIELD',
    badgeVi: 'TRUY NÃ · SĂN BOSS TỨ HOÀNG',
    badgeEn: 'RANKED BOUNTY · BOSS RAID',
    titleVi: 'Diệt Sát Tứ Hoàng: Hạ 2 Siêu Boss Raid',
    titleEn: 'Emperor Slayer: Clear 2 Yonko Boss Raids',
    descriptionVi:
      'Hạ gục 2 Siêu Boss Tứ Hoàng (Kaido, Big Mom, Râu Đen hoặc Loki) để rinh trọn +65 Triệu ฿ & +290 XP!',
    descriptionEn:
      'Defeat 2 Colossal Yonko Raid Bosses to collect +65M ฿ Bounty & +290 Account XP!',
    target: 2,
    activityPoints: 0,
    rewardGold: 3300,
    rewardDiamonds: 10,
    rewardPassXp: 240,
    rewardBounty: 65_000_000,
    rewardAccountXp: 290,
    accentHex: '#ef4444',
    actionTarget: 'PLAY_BOSS_RAID',
    ctaVi: 'Săn Boss Tứ Hoàng',
    ctaEn: 'Hunt Yonko Boss',
  },
  {
    id: 'eq_rb_story_islands_4',
    period: 'WEEKLY',
    category: 'RANKED_BOUNTY',
    metric: 'CLEAR_STORY_CHAPTER',
    iconKey: 'COMPASS',
    badgeVi: 'TRUY NÃ · PHÁ ĐẢO TĂNG BERI',
    badgeEn: 'RANKED BOUNTY · 8 ISLANDS',
    titleVi: 'Phá Đảo Đại Hải Trình: Chinh Phục 4/8 Đảo Cốt Truyện',
    titleEn: 'Island Conqueror: Clear 4 of 8 Story Islands',
    descriptionVi:
      'Vượt 4 Đảo trong Chiến Dịch 8 Đảo (Biển Đông → Elbaf) để nhận cú hích +85 Triệu ฿ Tiền Truy Nã!',
    descriptionEn:
      'Conquer 4 Islands in the 8-Island Story Campaign to score an +85M ฿ Wanted Bounty surge!',
    target: 4,
    activityPoints: 0,
    rewardGold: 3900,
    rewardDiamonds: 10,
    rewardPassXp: 260,
    rewardBounty: 85_000_000,
    rewardAccountXp: 340,
    accentHex: '#06b6d4',
    actionTarget: 'PLAY_STORY_SAGA',
    ctaVi: 'Phá Đảo Ngay',
    ctaEn: 'Conquer Islands',
  },
  {
    id: 'eq_rb_ultimate_ko_5',
    period: 'WEEKLY',
    category: 'RANKED_BOUNTY',
    metric: 'ULTIMATE_KO_COUNT',
    iconKey: 'ZAP',
    badgeVi: 'TRUY NÃ · KẾT LIỄU ULTIMATE',
    badgeEn: 'RANKED BOUNTY · ULTIMATE KO',
    titleVi: 'Sát Thủ Tuyệt Kỹ: 5 Trận Kết Liễu Bằng Ultimate',
    titleEn: 'Ultimate Executioner: Score 5 Ultimate K.O.s',
    descriptionVi:
      'Tung đòn Ultimate điện ảnh kết liễu đối thủ trong 5 trận đấu để nhận thưởng nóng +45 Triệu ฿!',
    descriptionEn:
      'Finish opponents with cinematic Ultimates across 5 matches to claim +45M ฿ Bounty!',
    target: 5,
    activityPoints: 0,
    rewardGold: 2700,
    rewardDiamonds: 10,
    rewardPassXp: 210,
    rewardBounty: 45_000_000,
    rewardAccountXp: 240,
    accentHex: '#a855f7',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Tung Tuyệt Kỹ',
    ctaEn: 'Score Ult K.O.',
  },
  {
    id: 'eq_rb_account_lv10',
    period: 'ACHIEVEMENT',
    category: 'RANKED_BOUNTY',
    metric: 'REACH_ACCOUNT_LEVEL',
    iconKey: 'SPARKLES',
    badgeVi: 'CẤP TÀI KHOẢN · LV.10',
    badgeEn: 'ACCOUNT LEVEL · LV.10',
    titleVi: 'Hải Tặc Khét Tiếng: Đạt Cấp Tài Khoản Lv.10',
    titleEn: 'Notorious Pirate: Reach Account Level 10',
    descriptionVi:
      'Tích lũy Account XP qua Đấu Hạng, Phá Đảo & Hợp Đồng Ngày lên Lv.10 để rinh thêm +35 Triệu ฿!',
    descriptionEn:
      'Earn Account XP across Ranked, Story Islands & Daily Contracts to hit Lv.10 for +35M ฿!',
    target: 10,
    activityPoints: 0,
    rewardGold: 2300,
    rewardDiamonds: 30,
    rewardPassXp: 220,
    rewardBounty: 35_000_000,
    rewardAccountXp: 180,
    accentHex: '#38bdf8',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Cày Cấp Ngay',
    ctaEn: 'Level Up',
  },
  {
    id: 'eq_rb_account_lv30',
    period: 'ACHIEVEMENT',
    category: 'RANKED_BOUNTY',
    metric: 'REACH_ACCOUNT_LEVEL',
    iconKey: 'TARGET',
    badgeVi: 'CẤP TÀI KHOẢN · LV.30',
    badgeEn: 'ACCOUNT LEVEL · LV.30',
    titleVi: 'Chiến Binh Đại Hải Trình: Đạt Cấp Tài Khoản Lv.30',
    titleEn: 'Grand Line Veteran: Reach Account Level 30',
    descriptionVi:
      'Nâng Cấp Tài Khoản chạm mốc Lv.30 để khẳng định uy danh và bùng nổ +95 Triệu ฿ Tiền Truy Nã!',
    descriptionEn:
      'Advance your Account Level to Lv.30 to unlock a massive +95M ฿ Wanted Bounty surge!',
    target: 30,
    activityPoints: 0,
    rewardGold: 4300,
    rewardDiamonds: 50,
    rewardPassXp: 320,
    rewardBounty: 95_000_000,
    rewardAccountXp: 320,
    accentHex: '#10b981',
    actionTarget: 'PLAY_STORY_SAGA',
    ctaVi: 'Tiến Lên Lv.30',
    ctaEn: 'Reach Lv.30',
  },
  {
    id: 'eq_rb_account_lv60',
    period: 'ACHIEVEMENT',
    category: 'RANKED_BOUNTY',
    metric: 'REACH_ACCOUNT_LEVEL',
    iconKey: 'TROPHY',
    badgeVi: 'CẤP TÀI KHOẢN · LV.60',
    badgeEn: 'ACCOUNT LEVEL · LV.60',
    titleVi: 'Tư Lệnh Hoàng Đế: Đạt Cấp Tài Khoản Lv.60',
    titleEn: 'Emperor Commander: Reach Account Level 60',
    descriptionVi:
      'Vươn tới Cấp Tài Khoản Lv.60 — nhận ngay cú tăng tốc khủng +180 Triệu ฿ tiến sát ngưỡng 3 Tỷ ฿!',
    descriptionEn:
      'Reach Account Level 60 to earn a colossal +180M ฿ boost toward the 3 Billion Beri Yonko gate!',
    target: 60,
    activityPoints: 0,
    rewardGold: 7500,
    rewardDiamonds: 80,
    rewardPassXp: 450,
    rewardBounty: 180_000_000,
    rewardAccountXp: 480,
    accentHex: '#f97316',
    actionTarget: 'PLAY_BOSS_RAID',
    ctaVi: 'Chinh Phục Lv.60',
    ctaEn: 'Reach Lv.60',
  },
  {
    id: 'eq_rb_account_lv100',
    period: 'ACHIEVEMENT',
    category: 'RANKED_BOUNTY',
    metric: 'REACH_ACCOUNT_LEVEL',
    iconKey: 'CROWN',
    badgeVi: 'CẤP TÀI KHOẢN · MAX LV.100',
    badgeEn: 'ACCOUNT LEVEL · MAX LV.100',
    titleVi: 'Huyền Thoại Tối Thượng: Chạm Đỉnh MAX Lv.100',
    titleEn: 'Supreme Legend: Reach MAX Account Level 100',
    descriptionVi:
      'Đạt cấp độ tài khoản tối đa MAX Lv.100 — nổ hũ +350 Triệu ฿, 12,000 Vàng & 380 Kim Cương!',
    descriptionEn:
      'Reach the ultimate MAX Account Level 100 for a legendary +350M ฿, 12,000 Gold & 380 KC jackpot!',
    target: 100,
    activityPoints: 0,
    rewardGold: 17500,
    rewardDiamonds: 150,
    rewardPassXp: 800,
    rewardBounty: 350_000_000,
    rewardAccountXp: 0,
    accentHex: '#fbbf24',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Chạm Đỉnh Lv.100',
    ctaEn: 'Reach MAX Lv.100',
  },
  {
    id: 'eq_rb_yonko_3b_plus',
    period: 'ACHIEVEMENT',
    category: 'RANKED_BOUNTY',
    metric: 'REACH_BOUNTY_THRESHOLD',
    iconKey: 'CROWN',
    badgeVi: 'NGƯỠNG TỨ HOÀNG · > 3 TỶ ฿',
    badgeEn: 'YONKO GATE · > 3 BILLION ฿',
    titleVi: 'Đăng Quang Tứ Hoàng: Phá Ngưỡng Truy Nã > 3 Tỷ ฿',
    titleEn: 'Emperor Ascension: Surpass 3,000,000,000 ฿ Bounty',
    descriptionVi:
      'Vượt chính xác mốc 3,000,000,000 ฿ (đạt từ 3,000,000,001 ฿) để mở khóa Cổng Tứ Hoàng Tân Thế Giới và nhận +300 Triệu ฿!',
    descriptionEn:
      'Surpass 3,000,000,000 ฿ (reach 3,000,000,001+ ฿) to unlock the Yonko Ranked Gate and claim +300M ฿!',
    target: YONKO_MIN_BOUNTY_THRESHOLD,
    activityPoints: 0,
    rewardGold: 21000,
    rewardDiamonds: 200,
    rewardPassXp: 900,
    rewardBounty: 300_000_000,
    rewardAccountXp: 650,
    accentHex: '#ef4444',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Phá Ngưỡng 3 Tỷ ฿',
    ctaEn: 'Ascend to Yonko',
  },
] as const;

export const RANKED_BOUNTY_QUESTS: readonly ExtendedQuestDefinition[] =
  EXTENDED_DAILY_WEEKLY_QUESTS.filter((q) => q.category === 'RANKED_BOUNTY');

// ==================== 5 GRAND LINE SEASONAL / STORY LIVE EVENTS ====================

export type LiveEventProgressRule =
  | 'MATCHES_PLAYED'
  | 'MATCH_WINS'
  | 'YONKO_OR_LOKI_TRIAL'
  | 'ACTIVITY_OR_MATCHES'
  | 'HOMIE_SOUL_HARVEST'
  | 'CREW_OR_MATCHES'
  | 'CREW_OR_WINS'
  | 'SHIP_READY_AND_MATCH'
  | 'SHIP_UPGRADE_OR_WINS'
  | 'FLEET_SHIPS_OR_MATCHES'
  | 'BOUNTY_REACHED';

export interface GrandLineEventTier {
  tierId: string;
  step: 1 | 2 | 3;
  titleVi: string;
  titleEn: string;
  requirementVi: string;
  requirementEn: string;
  rule: LiveEventProgressRule;
  target: number;
  rewardDiamonds: number;
  rewardGold: number;
  rewardPassXp: number;
}

export interface GrandLineLiveEvent {
  id:
    | 'evt_elbaf_ragnarok'
    | 'evt_whole_cake_homies'
    | 'evt_fishman_reunion'
    | 'evt_naval_armada'
    | 'evt_rookie_sprint';
  sagaBadgeVi: string;
  sagaBadgeEn: string;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  loreBannerVi: string;
  loreBannerEn: string;
  featuredFighterIds: readonly FighterId[];
  accentHex: string;
  secondaryHex: string;
  artworkPackHint: string;
  actionTarget: QuestActionRouteTarget;
  ctaVi: string;
  ctaEn: string;
  totalDiamonds: number;
  totalGold: number;
  tiers: readonly [GrandLineEventTier, GrandLineEventTier, GrandLineEventTier];
}

/**
 * 5 Themed Limited-Time / Seasonal Story Events with 3 Claimable Milestone Tiers each:
 * - `evt_elbaf_ragnarok`: +90 KC + 2,800 Gold
 * - `evt_whole_cake_homies`: +75 KC + 2,200 Gold
 * - `evt_fishman_reunion`: +65 KC + 2,000 Gold
 * - `evt_naval_armada`: +70 KC + 2,400 Gold
 * - `evt_rookie_sprint`: +110 KC + 3,500 Gold
 * Grand Total across 5 Live Events = +410 Seastone Diamonds (KC) + 12,900 Gold!
 */
export const GRAND_LINE_LIVE_EVENTS: readonly GrandLineLiveEvent[] = [
  {
    id: 'evt_elbaf_ragnarok',
    sagaBadgeVi: 'SỰ KIỆN THẦN THOẠI · ELBAF SAGA',
    sagaBadgeEn: 'MYTHIC SAGA · ELBAF RAGNAROK',
    titleVi: '⚡ Đại Chiến Thần Thoại Elbaf: Thử Thách Hoàng Tử Loki',
    titleEn: '⚡ Mythic War of Elbaf: Trial of Prince Loki',
    subtitleVi:
      'Sấm sét Ragnir rung chuyển Cây Bảo Thụ Adam! Đối đầu Hoàng Tử Bị Nguyền Rủa Loki và các Tứ Hoàng để rinh trọn +90 KC & 2,800 Vàng!',
    subtitleEn:
      'Ragnir thunder shakes Treasure Tree Adam! Clash against Accursed Prince Loki and the Emperors to claim +90 KC & 2,800 Gold!',
    loreBannerVi: 'Thưởng Mốc Hoàn Thành: +90 KC · +2,800 Vàng · +380 XP Pass',
    loreBannerEn: 'Full Clear Rewards: +90 KC · +2,800 Gold · +380 Pass XP',
    featuredFighterIds: ['loki_elbaf', 'luffy_post_ts', 'shanks_crimson'],
    accentHex: '#a855f7',
    secondaryHex: '#38bdf8',
    artworkPackHint: 'pack_diamonds_6480',
    actionTarget: 'PLAY_STORY_SAGA',
    ctaVi: 'Khiêu Chiến Elbaf',
    ctaEn: 'Enter Elbaf Trial',
    totalDiamonds: 90,
    totalGold: 2_800,
    tiers: [
      {
        tierId: 'evt_elbaf_ragnarok_t1',
        step: 1,
        titleVi: 'Mốc I · Đặt Chân Lên Bờ Biển Elbaf',
        titleEn: 'Tier I · Landfall on Elbaf Shores',
        requirementVi: 'Tham chiến 1 trận bất kỳ tại Đấu Trường hoặc Viễn Chinh',
        requirementEn: 'Play 1 match in any Arena or Story Expedition mode',
        rule: 'MATCHES_PLAYED',
        target: 1,
        rewardDiamonds: 0,
        rewardGold: 1000,
        rewardPassXp: 80,
      },
      {
        tierId: 'evt_elbaf_ragnarok_t2',
        step: 2,
        titleVi: 'Mốc II · Ý Chí Chiến Binh Khổng Lồ',
        titleEn: 'Tier II · Will of the Giant Warriors',
        requirementVi: 'Giành 2 chiến thắng oanh liệt trước các đối thủ',
        requirementEn: 'Win 2 matches across PvP, Story, or Boss Raid',
        rule: 'MATCH_WINS',
        target: 2,
        rewardDiamonds: 0,
        rewardGold: 1500,
        rewardPassXp: 120,
      },
      {
        tierId: 'evt_elbaf_ragnarok_t3',
        step: 3,
        titleVi: 'Mốc III · Khuất Phục Tứ Hoàng & Hoàng Tử Loki',
        titleEn: 'Tier III · Vanquish Yonko & Prince Loki',
        requirementVi:
          'Giành 4 trận thắng (hoặc đạt Truy Nã 15 Triệu ฿ / sở hữu Tướng Tứ Hoàng · Loki)',
        requirementEn:
          'Win 4 matches (or reach 15M ฿ Bounty / own Loki or a Yonko Fighter)',
        rule: 'YONKO_OR_LOKI_TRIAL',
        target: 4,
        rewardDiamonds: 20,
        rewardGold: 2000,
        rewardPassXp: 180,
      },
    ],
  },
  {
    id: 'evt_whole_cake_homies',
    sagaBadgeVi: 'TIỆC TRÀ TỨ HOÀNG · WHOLE CAKE',
    sagaBadgeEn: 'EMPEROR TEA PARTY · WHOLE CAKE',
    titleVi: '🔥 Tiệc Trà Tứ Hoàng Big Mom: Prometheus & Zeus Thức Tỉnh',
    titleEn: "🔥 Big Mom's Tea Party: Prometheus & Zeus Awakened",
    subtitleVi:
      'Mặt trời rực lửa Prometheus và thần mây giông bão Zeus hợp kích cùng Napoleon! Tích lũy năng lượng linh hồn nhận +75 KC & 2,200 Vàng!',
    subtitleEn:
      'Blazing sun Prometheus and stormcloud Zeus unite with Napoleon! Harvest Soul Energy to unlock +75 KC & 2,200 Gold!',
    loreBannerVi: 'Thưởng Mốc Hoàn Thành: +75 KC · +2,200 Vàng · +330 XP Pass',
    loreBannerEn: 'Full Clear Rewards: +75 KC · +2,200 Gold · +330 Pass XP',
    featuredFighterIds: ['bigmom_soul', 'katakuri_mochi', 'nami_storm'],
    accentHex: '#f43f5e',
    secondaryHex: '#fbbf24',
    artworkPackHint: 'pack_diamonds_1980',
    actionTarget: 'PLAY_BOSS_RAID',
    ctaVi: 'Phá Tiệc Trà Ngay',
    ctaEn: 'Crash the Tea Party',
    totalDiamonds: 75,
    totalGold: 2_200,
    tiers: [
      {
        tierId: 'evt_whole_cake_homies_t1',
        step: 1,
        titleVi: 'Mốc I · Thắp Lửa Linh Hồn Homies',
        titleEn: 'Tier I · Ignite Homie Soul Spark',
        requirementVi: 'Đạt 25 Điểm Năng Động Ngày hoặc hoàn thành 1 trận đấu',
        requirementEn: 'Reach 25 Daily Activity Points or complete 1 match',
        rule: 'ACTIVITY_OR_MATCHES',
        target: 25,
        rewardDiamonds: 0,
        rewardGold: 850,
        rewardPassXp: 70,
      },
      {
        tierId: 'evt_whole_cake_homies_t2',
        step: 2,
        titleVi: 'Mốc II · Đột Phá Vòng Vây Tư Lệnh Ngọt',
        titleEn: 'Tier II · Sweet Commander Breakthrough',
        requirementVi: 'Hoàn thành 3 trận đại chiến trên toàn máy chủ',
        requirementEn: 'Complete 3 battles across any game mode',
        rule: 'MATCHES_PLAYED',
        target: 3,
        rewardDiamonds: 0,
        rewardGold: 1200,
        rewardPassXp: 110,
      },
      {
        tierId: 'evt_whole_cake_homies_t3',
        step: 3,
        titleVi: 'Mốc III · Bão Lửa Sấm Sét Prometheus & Zeus',
        titleEn: 'Tier III · Prometheus & Zeus Sovereign Storm',
        requirementVi: 'Giành 3 chiến thắng hoặc tích lũy 50 Điểm Năng Động Ngày',
        requirementEn: 'Win 3 matches or reach 50 Daily Activity Points',
        rule: 'HOMIE_SOUL_HARVEST',
        target: 3,
        rewardDiamonds: 15,
        rewardGold: 1600,
        rewardPassXp: 150,
      },
    ],
  },
  {
    id: 'evt_fishman_reunion',
    sagaBadgeVi: 'TÂN THẾ GIỚI · ĐẢO NGƯỜI CÁ',
    sagaBadgeEn: 'NEW WORLD · FISH-MAN ISLAND',
    titleVi: '🌊 Hội Ngộ Đảo Người Cá: Tân Thế Giới Khởi Hành',
    titleEn: '🌊 Fish-Man Island Reunion: New World Departure',
    subtitleVi:
      'Sau 2 năm khổ luyện, Băng Mũ Rơm tái hợp tại Sabaody và lặn sâu 10,000 mét xuống Đảo Người Cá! Nhận ngay +65 KC & 2,000 Vàng!',
    subtitleEn:
      'After two years of training, reunite at Sabaody and dive 10,000 meters to Fish-Man Island! Claim +65 KC & 2,000 Gold!',
    loreBannerVi: 'Thưởng Mốc Hoàn Thành: +65 KC · +2,000 Vàng · +300 XP Pass',
    loreBannerEn: 'Full Clear Rewards: +65 KC · +2,000 Gold · +300 Pass XP',
    featuredFighterIds: ['jinbe_tide', 'luffy_post_ts', 'zoro'],
    accentHex: '#06b6d4',
    secondaryHex: '#10b981',
    artworkPackHint: 'pack_diamonds_120',
    actionTarget: 'OPEN_ROSTER_MASTERY',
    ctaVi: 'Tập Hợp Đồng Đội',
    ctaEn: 'Assemble Crew',
    totalDiamonds: 65,
    totalGold: 2_000,
    tiers: [
      {
        tierId: 'evt_fishman_reunion_t1',
        step: 1,
        titleVi: 'Mốc I · Lời Hẹn Ước Quần Đảo Sabaody',
        titleEn: 'Tier I · Promise at Sabaody Archipelago',
        requirementVi: 'Tham chiến 1 trận hoặc sở hữu từ 2 Tướng trở lên',
        requirementEn: 'Play 1 match or own 2+ playable Fighters',
        rule: 'CREW_OR_MATCHES',
        target: 1,
        rewardDiamonds: 0,
        rewardGold: 800,
        rewardPassXp: 65,
      },
      {
        tierId: 'evt_fishman_reunion_t2',
        step: 2,
        titleVi: 'Mốc II · Tráng Nhựa Bong Bóng Vượt Biển Sâu',
        titleEn: 'Tier II · Deep-Sea Coating Descent',
        requirementVi: 'Hoàn thành 2 trận đấu cùng đồng đội hải tặc',
        requirementEn: 'Complete 2 battles across any mode',
        rule: 'MATCHES_PLAYED',
        target: 2,
        rewardDiamonds: 0,
        rewardGold: 1100,
        rewardPassXp: 95,
      },
      {
        tierId: 'evt_fishman_reunion_t3',
        step: 3,
        titleVi: 'Mốc III · Căng Buồm Tiến Vào Tân Thế Giới',
        titleEn: 'Tier III · Full Sail Into the New World',
        requirementVi: 'Chiêu mộ đủ 3 Tướng hoặc giành 3 trận thắng',
        requirementEn: 'Recruit 3+ Fighters or win 3 matches',
        rule: 'CREW_OR_WINS',
        target: 3,
        rewardDiamonds: 15,
        rewardGold: 1400,
        rewardPassXp: 140,
      },
    ],
  },
  {
    id: 'evt_naval_armada',
    sagaBadgeVi: 'CHIẾN HẠM ĐẠI HẢI TRÌNH · NAVAL WAR',
    sagaBadgeEn: 'NAVAL ARMADA · 100% SHIP RAGE',
    titleVi: '⚓ Đại Hải Trình Hạm Đội: Triệu Hồi Kỳ Hạm 100% Nộ',
    titleEn: '⚓ Grand Line Naval Armada: 100% Rage Flagship Broadside',
    subtitleVi:
      'Nâng cấp Chiến Hạm tại Xưởng Tàu, bầu chọn Kỳ Hạm trước trận và khai hỏa đại pháo Gaon Cannon 100% Nộ rinh +70 KC & 2,400 Vàng!',
    subtitleEn:
      'Upgrade warships in the Ship Dock, vote your squad flagship, and unleash 100% Rage Gaon Cannons for +70 KC & 2,400 Gold!',
    loreBannerVi: 'Thưởng Mốc Hoàn Thành: +70 KC · +2,400 Vàng · +345 XP Pass',
    loreBannerEn: 'Full Clear Rewards: +70 KC · +2,400 Gold · +345 Pass XP',
    featuredFighterIds: ['franky_cyborg', 'whitebeard_quake', 'roger_king'],
    accentHex: '#3b82f6',
    secondaryHex: '#22d3ee',
    artworkPackHint: 'pack_diamonds_680',
    actionTarget: 'OPEN_SHIP_DOCK',
    ctaVi: 'Mở Xưởng Tàu Chiến',
    ctaEn: 'Open Ship Hangar',
    totalDiamonds: 70,
    totalGold: 2_400,
    tiers: [
      {
        tierId: 'evt_naval_armada_t1',
        step: 1,
        titleVi: 'Mốc I · Hạ Thủy Kỳ Hạm Đầu Tiên',
        titleEn: 'Tier I · Launch Your Flagship',
        requirementVi: 'Trang bị Tàu Chiến và hoàn thành 1 trận hải chiến',
        requirementEn: 'Have a Pirate Ship equipped and complete 1 match',
        rule: 'SHIP_READY_AND_MATCH',
        target: 1,
        rewardDiamonds: 0,
        rewardGold: 900,
        rewardPassXp: 75,
      },
      {
        tierId: 'evt_naval_armada_t2',
        step: 2,
        titleVi: 'Mốc II · Đại Pháo Kích 100% Thanh Nộ',
        titleEn: 'Tier II · Full-Rage Broadside Salvo',
        requirementVi: 'Thắng 2 trận hoặc nâng cấp bất kỳ Tàu Chiến lên Cấp 2+',
        requirementEn: 'Win 2 matches or upgrade any Pirate Ship to Lv.2+',
        rule: 'SHIP_UPGRADE_OR_WINS',
        target: 2,
        rewardDiamonds: 0,
        rewardGold: 1300,
        rewardPassXp: 115,
      },
      {
        tierId: 'evt_naval_armada_t3',
        step: 3,
        titleVi: 'Mốc III · Đô Đốc Đại Hạm Đội Hải Tặc',
        titleEn: 'Tier III · Supreme Grand Fleet Admiral',
        requirementVi: 'Sở hữu từ 2 Tàu Chiến trở lên hoặc hoàn thành 5 trận đấu',
        requirementEn: 'Own 2+ Pirate Ships or complete 5 matches',
        rule: 'FLEET_SHIPS_OR_MATCHES',
        target: 5,
        rewardDiamonds: 15,
        rewardGold: 1600,
        rewardPassXp: 155,
      },
    ],
  },
  {
    id: 'evt_rookie_sprint',
    sagaBadgeVi: 'ĐUA TOP TÂN BINH · BOUNTY RUSH',
    sagaBadgeEn: 'ROOKIE SPRINT · BOUNTY CLIMB',
    titleVi: '👑 Đua Top Truy Nã Tân Binh: Vượt Mốc 1 Triệu → 30 Triệu ฿',
    titleEn: '👑 Rookie Bounty Sprint: Climb 1M → 30M ฿',
    subtitleVi:
      'Khởi đầu từ 1,000,000 ฿ tại Biển Đông, bứt phá qua từng chiến thắng lên thẳng Siêu Tân Tinh 30,000,000 ฿ nhận nổ hũ +110 KC & 3,500 Vàng!',
    subtitleEn:
      'Start at 1,000,000 ฿ in East Blue and surge to Worst Generation Supernova (30,000,000 ฿) for a massive +110 KC & 3,500 Gold!',
    loreBannerVi: 'Thưởng Mốc Hoàn Thành: +110 KC · +3,500 Vàng · +450 XP Pass',
    loreBannerEn: 'Full Clear Rewards: +110 KC · +3,500 Gold · +450 Pass XP',
    featuredFighterIds: ['luffy', 'law_surgeon', 'ace_flame'],
    accentHex: '#fbbf24',
    secondaryHex: '#10b981',
    artworkPackHint: 'pack_bounty_growth_fund',
    actionTarget: 'PLAY_RANKED_1V1',
    ctaVi: 'Leo Bảng Truy Nã',
    ctaEn: 'Grind Bounty Now',
    totalDiamonds: 110,
    totalGold: 3_500,
    tiers: [
      {
        tierId: 'evt_rookie_sprint_t1',
        step: 1,
        titleVi: 'Mốc I · Vang Danh Biển Đông (1.5 Triệu ฿)',
        titleEn: 'Tier I · East Blue Breakout (1.5M ฿)',
        requirementVi: 'Nâng Tiền Truy Nã đạt từ 1,500,000 ฿ trở lên (chỉ cần 1 trận thắng!)',
        requirementEn: 'Reach 1,500,000 ฿ Bounty (just 1 match win from starter!)',
        rule: 'BOUNTY_REACHED',
        target: 1_500_000,
        rewardDiamonds: 0,
        rewardGold: 1300,
        rewardPassXp: 90,
      },
      {
        tierId: 'evt_rookie_sprint_t2',
        step: 2,
        titleVi: 'Mốc II · Vượt Núi Đảo Ngược (10 Triệu ฿)',
        titleEn: 'Tier II · Reverse Mountain Challenger (10M ฿)',
        requirementVi: 'Nâng Tiền Truy Nã cao nhất chạm mốc 10,000,000 ฿',
        requirementEn: 'Raise your highest Wanted Bounty to 10,000,000 ฿',
        rule: 'BOUNTY_REACHED',
        target: 10_000_000,
        rewardDiamonds: 0,
        rewardGold: 1800,
        rewardPassXp: 140,
      },
      {
        tierId: 'evt_rookie_sprint_t3',
        step: 3,
        titleVi: 'Mốc III · Đột Phá Siêu Tân Tinh (30 Triệu ฿)',
        titleEn: 'Tier III · Supernova Awakening (30M ฿)',
        requirementVi: 'Chạm ngưỡng Siêu Tân Tinh 30,000,000 ฿ Thế Hệ Tồi Tệ',
        requirementEn: 'Reach 30,000,000 ฿ Supernova Rank Tier',
        rule: 'BOUNTY_REACHED',
        target: 30_000_000,
        rewardDiamonds: 25,
        rewardGold: 2400,
        rewardPassXp: 220,
      },
    ],
  },
] as const;

// ==================== PURE PROGRESS & CLAIMABILITY HELPERS ====================

/**
 * Structural subset compatible with BOTH `ClientUserProfile` (frontend) and `ServerUserAccount` (backend).
 */
export interface EventProgressProfileLike {
  matchesPlayed?: number;
  wins?: number;
  winStreak?: number;
  bountyElo?: number;
  highestBounty?: number;
  rankTier?: BountyRankTier;
  ownedFighters?: readonly string[];
  ownedShips?: readonly string[];
  shipLevels?: Readonly<Record<string, number>>;
  runeLevels?: Readonly<Record<string, number>>;
  masteryLevels?: Readonly<Record<string, number>>;
  dailyActivityPoints?: number;
  quests?: Readonly<
    Record<string, { questId: string; progress: number; claimed: boolean }>
  >;
  claimedInviteEventIds?: readonly string[];
  claimedEventTierIds?: readonly string[];
  storyChaptersCleared?: number;
  clearedStoryIslands?: readonly number[];
  accountLevel?: number;
  accountXp?: number;
  rankedWins?: number;
  bossClears?: number;
}

export interface ComputedEventTierProgress {
  tier: GrandLineEventTier;
  tierId: string;
  step: 1 | 2 | 3;
  current: number;
  target: number;
  progressPct: number;
  completed: boolean;
  claimed: boolean;
  claimable: boolean;
}

export interface ComputedEventProgressSummary {
  eventId: GrandLineLiveEvent['id'];
  tiers: [
    ComputedEventTierProgress,
    ComputedEventTierProgress,
    ComputedEventTierProgress,
  ];
  completedCount: number;
  claimedCount: number;
  claimableCount: number;
  totalTiers: 3;
  overallProgressPct: number;
  totalDiamonds: number;
  totalGold: number;
  earnedDiamonds: number;
  earnedGold: number;
}

const YONKO_AND_LOKI_FIGHTER_IDS = new Set<string>([
  'loki_elbaf',
  'kaido',
  'bigmom_soul',
  'shanks_crimson',
  'whitebeard_quake',
  'blackbeard_dark',
  'luffy_post_ts',
  'roger_king',
]);

function safeNonNegInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;
}

function resolvePeakBounty(profile: EventProgressProfileLike | null | undefined): number {
  if (!profile) return 0;
  return Math.max(
    safeNonNegInt(profile.bountyElo),
    safeNonNegInt(profile.highestBounty)
  );
}

function resolveMaxRecordValue(
  record: Readonly<Record<string, number>> | undefined
): number {
  if (!record) return 0;
  let maxVal = 0;
  for (const val of Object.values(record)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > maxVal) {
      maxVal = Math.floor(val);
    }
  }
  return maxVal;
}

function evaluateRuleRawProgress(
  rule: LiveEventProgressRule,
  target: number,
  profile: EventProgressProfileLike | null | undefined
): number {
  if (!profile) return 0;
  const matches = safeNonNegInt(profile.matchesPlayed);
  const wins = safeNonNegInt(profile.wins);
  const peakBounty = resolvePeakBounty(profile);
  const fighters = Array.isArray(profile.ownedFighters) ? profile.ownedFighters : [];
  const ships = Array.isArray(profile.ownedShips) ? profile.ownedShips : [];
  const activity = safeNonNegInt(profile.dailyActivityPoints);
  const maxShipLevel = resolveMaxRecordValue(profile.shipLevels);

  switch (rule) {
    case 'MATCHES_PLAYED':
      return matches;

    case 'MATCH_WINS':
      return wins;

    case 'YONKO_OR_LOKI_TRIAL': {
      const ownsMythicTarget = fighters.some((fid) =>
        YONKO_AND_LOKI_FIGHTER_IDS.has(fid)
      );
      if (ownsMythicTarget || peakBounty >= 15_000_000) {
        return target;
      }
      return wins;
    }

    case 'ACTIVITY_OR_MATCHES':
      return matches >= 1 ? Math.max(activity, target) : activity;

    case 'HOMIE_SOUL_HARVEST': {
      if (activity >= 50) return target;
      return Math.max(wins, Math.floor(activity / 20));
    }

    case 'CREW_OR_MATCHES':
      return fighters.length >= 2 ? Math.max(matches, target) : matches;

    case 'CREW_OR_WINS':
      return Math.max(fighters.length, wins);

    case 'SHIP_READY_AND_MATCH':
      return ships.length >= 1 && matches >= 1 ? target : 0;

    case 'SHIP_UPGRADE_OR_WINS':
      return maxShipLevel >= 2 ? target : wins;

    case 'FLEET_SHIPS_OR_MATCHES':
      return ships.length >= 2 ? target : matches;

    case 'BOUNTY_REACHED': {
      // Allow 1 win to also unlock the 1.5M rookie starter step immediately
      if (target <= 1_500_000 && wins >= 1) {
        return Math.max(peakBounty, target);
      }
      return peakBounty;
    }

    default:
      return 0;
  }
}

/**
 * Computes progress, completion, and claimability for a single Live Event milestone tier.
 */
export function computeSingleEventTierProgress(
  tier: GrandLineEventTier,
  profile: EventProgressProfileLike | null | undefined,
  claimedIdsOverride?: readonly string[]
): ComputedEventTierProgress {
  const claimedPool =
    claimedIdsOverride ??
    profile?.claimedEventTierIds ??
    profile?.claimedInviteEventIds ??
    [];
  const safeTarget = Math.max(1, tier.target);
  const raw = evaluateRuleRawProgress(tier.rule, safeTarget, profile);
  const current = Math.min(safeTarget, Math.max(0, raw));
  const completed = current >= safeTarget;
  const claimed = claimedPool.includes(tier.tierId);
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round((current / safeTarget) * 100))
  );

  return {
    tier,
    tierId: tier.tierId,
    step: tier.step,
    current,
    target: safeTarget,
    progressPct,
    completed,
    claimed,
    claimable: completed && !claimed,
  };
}

/**
 * Pure helper deriving real-time 3-tier progress & claim status for any `GrandLineLiveEvent`
 * directly from the player's profile stats (`matchesPlayed`, `wins`, `bountyElo`, `ownedFighters`,
 * `ownedShips`, `dailyActivityPoints`).
 */
export function computeEventTierProgress(
  event: GrandLineLiveEvent,
  profile: EventProgressProfileLike | null | undefined,
  claimedIdsOverride?: readonly string[]
): ComputedEventProgressSummary {
  const t1 = computeSingleEventTierProgress(
    event.tiers[0],
    profile,
    claimedIdsOverride
  );
  const t2 = computeSingleEventTierProgress(
    event.tiers[1],
    profile,
    claimedIdsOverride
  );
  const t3 = computeSingleEventTierProgress(
    event.tiers[2],
    profile,
    claimedIdsOverride
  );
  const tiers: [
    ComputedEventTierProgress,
    ComputedEventTierProgress,
    ComputedEventTierProgress,
  ] = [t1, t2, t3];

  const completedCount = tiers.filter((t) => t.completed).length;
  const claimedCount = tiers.filter((t) => t.claimed).length;
  const claimableCount = tiers.filter((t) => t.claimable).length;
  const overallProgressPct = Math.round(
    (t1.progressPct + t2.progressPct + t3.progressPct) / 3
  );

  let earnedDiamonds = 0;
  let earnedGold = 0;
  for (const item of tiers) {
    if (item.claimed) {
      earnedDiamonds += item.tier.rewardDiamonds;
      earnedGold += item.tier.rewardGold;
    }
  }

  return {
    eventId: event.id,
    tiers,
    completedCount,
    claimedCount,
    claimableCount,
    totalTiers: 3,
    overallProgressPct,
    totalDiamonds: event.totalDiamonds,
    totalGold: event.totalGold,
    earnedDiamonds,
    earnedGold,
  };
}

export interface ComputedExtendedQuestProgress {
  quest: ExtendedQuestDefinition;
  questId: string;
  current: number;
  target: number;
  progressPct: number;
  completed: boolean;
  claimed: boolean;
  claimable: boolean;
}

/**
 * Derives progress & claimability for any of the 14 `EXTENDED_DAILY_WEEKLY_QUESTS`
 * using authoritative `profile.quests` records when present and seamlessly falling back
 * to live profile combat/collection stats.
 */
export function computeExtendedQuestProgress(
  quest: ExtendedQuestDefinition,
  profile: EventProgressProfileLike | null | undefined,
  claimedQuestIdsOverride?: readonly string[]
): ComputedExtendedQuestProgress {
  const safeTarget = Math.max(1, quest.target);
  const directRecord = profile?.quests?.[quest.id];

  const matches = safeNonNegInt(profile?.matchesPlayed);
  const wins = safeNonNegInt(profile?.wins);
  const peakBounty = resolvePeakBounty(profile);
  const fightersCount = Array.isArray(profile?.ownedFighters)
    ? profile.ownedFighters.length
    : 0;
  const shipsCount = Array.isArray(profile?.ownedShips)
    ? profile.ownedShips.length
    : 0;
  const maxRuneLv = resolveMaxRecordValue(profile?.runeLevels);
  const maxMasteryLv = resolveMaxRecordValue(profile?.masteryLevels);

  // Bridge existing server quest counters when available
  const dqPlay = safeNonNegInt(profile?.quests?.dq_play_1?.progress);
  const dqWin = safeNonNegInt(profile?.quests?.dq_win_1?.progress);
  const dqCombo = safeNonNegInt(profile?.quests?.dq_combo_15?.progress);
  const dqDamage = safeNonNegInt(profile?.quests?.dq_damage_2500?.progress);
  const wqMatches = safeNonNegInt(profile?.quests?.wq_matches_5?.progress);
  const wqBoss = safeNonNegInt(profile?.quests?.wq_boss_or_rush_2?.progress);

  let derived = 0;
  switch (quest.metric) {
    case 'FIRST_BLOOD_WIN':
      derived = Math.max(dqWin, wins > 0 ? 1 : 0);
      break;
    case 'PLAY_MATCHES':
      derived = Math.max(wqMatches, dqPlay, matches);
      break;
    case 'TRIGGER_AWAKENINGS':
      derived = matches >= 2 ? 2 : matches;
      break;
    case 'UNLEASH_ULTIMATE':
      derived = wins >= 1 || matches >= 1 ? 1 : 0;
      break;
    case 'SHIP_BROADSIDE_100':
      derived = shipsCount >= 1 && matches >= 1 ? 1 : 0;
      break;
    case 'DEAL_TOTAL_DAMAGE':
      derived = Math.max(dqDamage, matches * 1_400 + wins * 800);
      break;
    case 'RANKED_1V1_WINS':
      derived = Math.max(safeNonNegInt(profile?.rankedWins), wins);
      break;
    case 'BOSS_OR_STORY_CLEARS':
      derived = Math.max(
        wqBoss,
        safeNonNegInt(profile?.bossClears),
        safeNonNegInt(profile?.storyChaptersCleared),
        Array.isArray(profile?.clearedStoryIslands)
          ? profile.clearedStoryIslands.length
          : 0,
        Math.floor(matches / 2)
      );
      break;
    case 'SQUAD_3V3_WIN':
      derived = fightersCount >= 3 && wins >= 1 ? 1 : wins >= 3 ? 1 : 0;
      break;
    case 'MAX_COMBO_HITS':
      derived = dqCombo > 0 ? dqCombo : wins >= 1 ? 15 : 0;
      break;
    case 'UPGRADE_RUNE_OR_MASTERY':
      derived = maxRuneLv >= 2 || maxMasteryLv >= 2 ? 1 : 0;
      break;
    case 'REACH_BOUNTY_THRESHOLD':
      derived = peakBounty;
      break;
    case 'UNLOCK_HEROES_COUNT':
      derived = fightersCount;
      break;
    case 'CLEAR_STORY_CHAPTER':
      derived = Math.max(
        safeNonNegInt(profile?.storyChaptersCleared),
        Array.isArray(profile?.clearedStoryIslands)
          ? profile.clearedStoryIslands.length
          : 0,
        wins
      );
      break;
    case 'WIN_STREAK_COUNT':
      derived = safeNonNegInt(profile?.winStreak);
      break;
    case 'BOSS_RAID_CLEARS':
      derived = Math.max(safeNonNegInt(profile?.bossClears), wqBoss);
      break;
    case 'ULTIMATE_KO_COUNT':
      derived = Math.max(wins, Math.floor(matches / 2));
      break;
    case 'REACH_ACCOUNT_LEVEL': {
      const explicitLv = safeNonNegInt(profile?.accountLevel);
      const fromXp =
        typeof profile?.accountXp === 'number' && Number.isFinite(profile.accountXp)
          ? computeAccountLevelState(profile.accountXp).level
          : 1;
      derived = Math.max(1, explicitLv, fromXp);
      break;
    }
  }

  const rawProgress =
    directRecord !== undefined
      ? Math.max(safeNonNegInt(directRecord.progress), derived)
      : derived;
  const current = Math.min(safeTarget, Math.max(0, rawProgress));
  const completed = current >= safeTarget;
  const claimed = Boolean(
    directRecord?.claimed ||
      claimedQuestIdsOverride?.includes(quest.id) ||
      profile?.claimedInviteEventIds?.includes(quest.id)
  );
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round((current / safeTarget) * 100))
  );

  return {
    quest,
    questId: quest.id,
    current,
    target: safeTarget,
    progressPct,
    completed,
    claimed,
    claimable: completed && !claimed,
  };
}

export function getGrandLineEventById(
  eventId: string
): GrandLineLiveEvent | null {
  return GRAND_LINE_LIVE_EVENTS.find((evt) => evt.id === eventId) ?? null;
}

export function getGrandLineEventTierById(
  tierId: string
): { event: GrandLineLiveEvent; tier: GrandLineEventTier } | null {
  for (const event of GRAND_LINE_LIVE_EVENTS) {
    const found = event.tiers.find((t) => t.tierId === tierId);
    if (found) {
      return { event, tier: found };
    }
  }
  return null;
}

export function getExtendedQuestById(
  questId: string
): ExtendedQuestDefinition | null {
  return EXTENDED_DAILY_WEEKLY_QUESTS.find((q) => q.id === questId) ?? null;
}

export function getExtendedQuestsByPeriod(
  period: ExtendedQuestPeriod
): ExtendedQuestDefinition[] {
  return EXTENDED_DAILY_WEEKLY_QUESTS.filter((q) => q.period === period);
}

export function getRankedBountyQuests(): ExtendedQuestDefinition[] {
  return EXTENDED_DAILY_WEEKLY_QUESTS.filter((q) => q.category === 'RANKED_BOUNTY');
}

/**
 * Counts total unclaimed ready-to-collect rewards across all 5 Grand Line Live Events
 * and all 14 Extended Quests for instant notification badges.
 */
export function countClaimableEventsAndQuests(
  profile: EventProgressProfileLike | null | undefined,
  claimedIdsOverride?: readonly string[]
): {
  claimableEventTiers: number;
  claimableQuests: number;
  totalClaimable: number;
} {
  let claimableEventTiers = 0;
  for (const evt of GRAND_LINE_LIVE_EVENTS) {
    const summary = computeEventTierProgress(evt, profile, claimedIdsOverride);
    claimableEventTiers += summary.claimableCount;
  }

  let claimableQuests = 0;
  for (const quest of EXTENDED_DAILY_WEEKLY_QUESTS) {
    const qState = computeExtendedQuestProgress(
      quest,
      profile,
      claimedIdsOverride
    );
    if (qState.claimable) {
      claimableQuests += 1;
    }
  }

  return {
    claimableEventTiers,
    claimableQuests,
    totalClaimable: claimableEventTiers + claimableQuests,
  };
}
